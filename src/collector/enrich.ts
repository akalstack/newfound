import { analyze, startInfo } from '../core/analyze.ts';
import { DAY_MS, isoDay } from '../core/text.ts';
import type { Tool } from '../core/types.ts';
import { BudgetError, mapLimit, type GitHub } from './github.ts';

interface Node {
  databaseId: number; nameWithOwner: string; stargazerCount: number; forkCount: number; isArchived: boolean; pushedAt: string;
  issues: { totalCount: number };
  releases: { totalCount: number; nodes: { tagName: string; publishedAt: string | null }[] };
  defaultBranchRef: { name: string; target: { history?: { totalCount: number; nodes: { author: { email: string | null } | null }[] } } } | null;
  root: { entries?: { name: string; type: string }[] } | null;
  readme: { text?: string | null } | null;
}

// GitHub limits GraphQL by compute time, so this asks only for what the rules use, in small batches.
const QUERY = `query($ids:[ID!]!,$since:GitTimestamp!){nodes(ids:$ids){... on Repository{
  databaseId nameWithOwner stargazerCount forkCount isArchived pushedAt
  issues(states:OPEN){totalCount}
  releases(first:1,orderBy:{field:CREATED_AT,direction:DESC}){totalCount nodes{tagName publishedAt}}
  defaultBranchRef{name target{... on Commit{history(first:50,since:$since){totalCount nodes{author{email}}}}}}
  root:object(expression:"HEAD:"){... on Tree{entries{name type}}}
  readme:object(expression:"HEAD:README.md"){... on Blob{text}}
}}}`;

/** Adds README analysis and activity signals. Returns ids of repositories that no longer exist or were archived. */
export async function enrich(gh: GitHub, tools: Tool[], now: Date, log: (m: string) => void, onReadme: (tool: Tool, branch: string, readme: string) => void): Promise<Set<number>> {
  const gone = new Set<number>();
  const since = new Date(now.getTime() - 30 * DAY_MS).toISOString();
  const batches: Tool[][] = [];
  let done = 0;
  for (let i = 0; i < tools.length; i += 10) batches.push(tools.slice(i, i + 10));

  const run = async (batch: Tool[]): Promise<void> => {
    let result;
    try {
      result = await gh.graphql<{ nodes: (Node | null)[] }>(QUERY, { ids: batch.map((t) => t.nodeId), since });
    } catch (error) {
      if (error instanceof BudgetError) return log(`Enrichment stopped: ${error.message}`);
      if (batch.length > 1) return split(batch);
      return log(`Could not enrich ${batch[0]!.repo}`);
    }
    // GitHub cuts large answers short with RESOURCE_LIMITS_EXCEEDED; smaller batches then succeed.
    if (!result.data || result.errors?.some((e) => e.type !== 'NOT_FOUND')) {
      if (batch.length > 1) return split(batch);
      return log(`Could not enrich ${batch[0]!.repo}`);
    }
    for (const [i, tool] of batch.entries()) {
      const node = result.data.nodes[i];
      if (!node || node.isArchived) {
        gone.add(tool.id);
        continue;
      }
      // README.md is by far the most common spelling; anything else costs one more request.
      const path = node.readme?.text ? 'README.md' : (node.root?.entries?.find((e) => /^readme(\.|$)/i.test(e.name))?.name ?? null);
      const readme = node.readme?.text ?? (path ? await otherReadme(gh, node.nameWithOwner) : '');
      apply(tool, node, path, readme, now);
      onReadme(tool, node.defaultBranchRef?.name ?? 'main', readme);
    }
    done += batch.length;
    if (Math.floor(done / 500) > Math.floor((done - batch.length) / 500)) log(`Read ${done} of ${tools.length}`);
  };
  const split = async (batch: Tool[]) => {
    const half = Math.ceil(batch.length / 2);
    await run(batch.slice(0, half));
    await run(batch.slice(half));
  };
  await mapLimit(batches, 4, run);
  return gone;
}

async function otherReadme(gh: GitHub, repo: string): Promise<string> {
  const { data } = await gh.get<{ content?: string }>(`/repos/${repo}/readme`).catch(() => ({ data: null }));
  return data?.content ? Buffer.from(data.content, 'base64').toString('utf8') : '';
}

function apply(tool: Tool, node: Node, readmePath: string | null, readme: string, now: Date): void {
  const entries = node.root?.entries ?? [];
  const branch = node.defaultBranchRef?.name ?? 'main';
  const history = node.defaultBranchRef?.target.history;
  Object.assign(tool, {
    repo: node.nameWithOwner,
    stars: node.stargazerCount,
    forks: node.forkCount,
    pushedAt: node.pushedAt,
    openIssues: node.issues.totalCount,
    releases: node.releases.totalCount,
    latestRelease: node.releases.nodes[0]?.publishedAt ? { tag: node.releases.nodes[0].tagName, at: node.releases.nodes[0].publishedAt } : null,
    commits30d: history?.totalCount ?? 0,
    authors30d: new Set(history?.nodes.map((n) => n.author?.email?.toLowerCase() ?? '?')).size,
    updatedAt: now.toISOString(),
    enrichedAt: now.toISOString(),
    ...analyze({ repo: node.nameWithOwner, description: tool.description, topics: tool.topics, language: tool.language, readme }),
    start: startInfo({
      repo: node.nameWithOwner, branch, readme, homepage: tool.homepage,
      readmePath,
      rootEntries: entries.map((e) => e.name),
    }),
  });
}

interface Week { week: number; total: number; days: number[] }

/** Joins weekly rows into one daily series that ends today and keeps the last 35 days. */
export function dailySeries(weeks: Week[], now: Date): { start: string; days: number[] } | null {
  const sorted = [...weeks].sort((a, b) => a.week - b.week);
  if (!sorted.length) return null;
  const first = sorted[0]!.week * 1000;
  const length = Math.floor((now.getTime() - first) / DAY_MS) + 1;
  const all = sorted.flatMap((w) => w.days).slice(0, length);
  const skip = Math.max(0, all.length - 35);
  return { start: isoDay(new Date(first + skip * DAY_MS)), days: all.slice(skip) };
}

export async function addHistory(gh: GitHub, tools: Tool[], reserve: number, now: Date, log: (m: string) => void): Promise<number> {
  let done = 0;
  let stopped = false;
  await mapLimit(tools, 8, async (tool) => {
    if (stopped || gh.coreRemaining <= reserve) return;
    try {
      const { data } = await gh.get<Week[]>(`/repos/${tool.repo}/stargazers/history?per_page=7`);
      const series = data && dailySeries(data, now);
      if (series) {
        tool.history = { fetchedAt: now.toISOString(), ...series };
        done++;
      }
    } catch (error) {
      if (error instanceof BudgetError) stopped = true;
      log(`Star history: ${(error as Error).message}`);
    }
  });
  return done;
}
