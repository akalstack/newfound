import { parseArgs } from 'node:util';
import overridesJson from '../../config/overrides.json';
import discovery from '../../config/discovery.json';
import watched from '../../config/watched-orgs.json';
import { analyze, categorize, ecosystemsOf } from '../core/analyze.ts';
import { excludeReason, suspiciousStars } from '../core/exclude.ts';
import { cautions, computeGrowth, computeScore, WINDOWS } from '../core/rank.ts';
import { ageDays, cleanLine, hideEmails, isRepo, safeUrl } from '../core/text.ts';
import type { Growth, Score, Tool, WindowId } from '../core/types.ts';
import { discover, floorFor } from './discover.ts';
import { addHistory, enrich } from './enrich.ts';
import { collectIcons, pruneIcons, type IconJob } from './icons.ts';
import { readmeIcons } from './icon-sources.ts';
import { GitHub, readToken, type SearchItem } from './github.ts';
import { writeLists } from './lists.ts';
import { writePublicFiles } from './publish.ts';
import { readDataset, readSnapshots, writeDataset, writeJson, writeSnapshot } from './store.ts';

const { values } = parseArgs({
  options: {
    out: { type: 'string', default: 'data' },
    'enrich-max': { type: 'string', default: '1500' },
    'history-max': { type: 'string', default: '800' },
    'icon-minutes': { type: 'string', default: '8' },
    /** Read every README again, for example after changing the rules. */
    reread: { type: 'boolean', default: false },
    'core-reserve': { type: 'string', default: '50' },
  },
});
const overrides = overridesJson as { exclude: Record<string, string>; include: Record<string, string>; categories: Record<string, string[]>; icons: Record<string, string> };
const log = (m: string) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${m}`);
const now = new Date();
const stampNow = now.toISOString();
const gh = new GitHub(readToken());

const previous = readDataset(values.out);
const byId = new Map<number, Tool>((previous?.tools ?? []).map((t) => [t.id, t]));
log(`Starting with ${byId.size} known tools`);

const { items, watchedIds } = await discover((q, page) => gh.search(q, page), discovery.tiers, watched, now.getTime(), log);
log(`Discovery found ${items.size} repositories, ${watchedIds.size} from watched organisations`);

const excluded: Record<string, string> = {};
function reasonToDrop(item: SearchItem): string | null {
  const key = item.full_name.toLowerCase();
  if (overrides.include[key]) return null;
  if (overrides.exclude[key]) return overrides.exclude[key];
  return excludeReason({ repo: item.full_name, description: item.description ?? '', topics: item.topics ?? [], fork: item.fork, archived: item.archived, stars: item.stargazers_count, forks: item.forks_count, language: item.language });
}

function toTool(item: SearchItem, known: Tool | undefined): Tool {
  const spdx = item.license?.spdx_id ?? null;
  const base = {
    id: item.id, nodeId: item.node_id, repo: item.full_name,
    description: cleanLine(item.description, 300), homepage: safeUrl(item.homepage),
    createdAt: item.created_at, firstSeenAt: known?.firstSeenAt ?? stampNow, updatedAt: stampNow, pushedAt: item.pushed_at,
    stars: item.stargazers_count, forks: item.forks_count, licence: spdx === 'NOASSERTION' ? 'custom' : spdx,
    language: item.language, topics: (item.topics ?? []).slice(0, 12), watched: watchedIds.has(item.id),
  };
  if (known) return { ...known, ...base };
  return {
    ...base, ...analyze({ ...base, readme: '' }), openIssues: item.open_issues_count, enrichedAt: null, releases: null,
    latestRelease: null, commits30d: null, authors30d: null, start: null, icon: null, history: null, notes: [],
    growth: {} as Record<WindowId, Growth>, score: {} as Record<WindowId, Score>,
  };
}

for (const item of items.values()) {
  if (!isRepo(item.full_name)) continue;
  const reason = reasonToDrop(item);
  if (reason) {
    excluded[item.full_name] = reason;
    byId.delete(item.id);
  } else {
    byId.set(item.id, toTool(item, byId.get(item.id)));
  }
}

const age = (t: Tool) => ageDays(t.createdAt, now);
const pace = (t: Tool) => t.stars / Math.max(1, age(t));
const staleHours = (iso: string | null | undefined) => (iso ? (now.getTime() - Date.parse(iso)) / 3_600_000 : Infinity);

const toEnrich = [...byId.values()]
  .filter((t) => values.reread || !t.icon || staleHours(t.enrichedAt) > (age(t) < 7 ? 6 : 24) || !items.has(t.id))
  .sort((a, b) => Number(a.enrichedAt !== null) - Number(b.enrichedAt !== null) || pace(b) - pace(a))
  .slice(0, Number(values['enrich-max']));
log(`Reading README and activity for ${toEnrich.length} tools`);
const ownerIds = new Map([...items.values()].map((i) => [i.id, i.owner?.id ?? null]));
const iconJobs: IconJob[] = [];
const gone = await enrich(gh, toEnrich, now, log, (tool, branch, readme) =>
  iconJobs.push({ tool, ownerId: ownerIds.get(tool.id) ?? null, readme: readmeIcons(tool.repo, branch, readme) }));
for (const id of gone) byId.delete(id);

for (const [id, tool] of byId) {
  const key = tool.repo.toLowerCase();
  if (!overrides.include[key] && suspiciousStars(tool)) {
    excluded[tool.repo] = 'suspicious stars';
    byId.delete(id);
    continue;
  }
  const manual = overrides.categories[key];
  // Worked out again on every run, so a change to the rules applies to every tool at once.
  tool.categories = manual ?? categorize(tool);
  tool.ecosystems = ecosystemsOf(tool);
  const tooSmall = tool.stars < floorFor(discovery.tiers, age(tool)) / 2 && !tool.watched;
  if (age(tool) > discovery.tiers.at(-1)!.maxAgeDays || (tooSmall && !items.has(id)) || overrides.exclude[key]) byId.delete(id);
}

const toDate = [...byId.values()]
  .filter((t) => age(t) > 1 && staleHours(t.history?.fetchedAt) > 20)
  .sort((a, b) => Number(a.history !== null) - Number(b.history !== null) || pace(b) - pace(a))
  .slice(0, Number(values['history-max']));
log(`Reading star history for up to ${toDate.length} tools`);
const histories = await addHistory(gh, toDate, Number(values['core-reserve']), now, log);

const jobs = iconJobs.filter((j) => byId.has(j.tool.id) && ownerIds.has(j.tool.id));
log(`Checking icons for ${jobs.length} tools`);
await collectIcons(gh, values.out, jobs, overrides.icons, { coreReserve: Number(values['core-reserve']), deadline: Date.now() + Number(values['icon-minutes']) * 60_000 }, now, log);

const snapshots = readSnapshots(values.out);
const tools = [...byId.values()];
for (const tool of tools) {
  tool.description = hideEmails(tool.description);
  tool.intro = hideEmails(tool.intro);
  tool.claimsFast &&= hideEmails(tool.claimsFast);
  for (const m of tool.maturity) m.quote = hideEmails(m.quote);
  const own = snapshots.get(tool.id) ?? [];
  for (const window of WINDOWS) {
    tool.growth[window] = computeGrowth(tool, window, own);
    tool.score[window] = computeScore(tool, window, tool.growth[window]);
  }
  tool.notes = cautions(tool);
}
tools.sort((a, b) => b.score.week.total - a.score.week.total || a.id - b.id);

if (previous && tools.length < previous.tools.length / 2) {
  throw new Error(`Refusing to write: ${tools.length} tools, down from ${previous.tools.length}. Nothing was changed.`);
}
pruneIcons(values.out, tools);
writeSnapshot(values.out, now, tools);
writeDataset(values.out, stampNow, tools);
writeJson(values.out, 'excluded.json', excluded);
writeJson(values.out, 'meta.json', {
  generatedAt: stampNow, tools: tools.length, excluded: Object.keys(excluded).length, discovered: items.size,
  newlySeen: tools.filter((t) => t.firstSeenAt === stampNow).length, histories, icons: count(tools, (t) => t.icon?.source ?? 'not checked yet'), requests: gh.requests,
  growthBasis: Object.fromEntries(WINDOWS.map((w) => [w, count(tools, (t) => t.growth[w].basis)])),
});
writePublicFiles(values.out, tools, now);
writeLists(values.out, tools, now);
log(`Wrote ${tools.length} tools, ${Object.keys(excluded).length} excluded, ${gh.requests} requests, ${Number.isFinite(gh.coreRemaining) ? gh.coreRemaining : "unknown"} core requests left`);

function count(list: Tool[], key: (t: Tool) => string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of list) out[key(t)] = (out[key(t)] ?? 0) + 1;
  return out;
}
