import { suspiciousStars } from './exclude.ts';
import type { Candidate, Live } from './live.ts';
import { DAY_MS, isoDay, nameOf, parseRepo } from './text.ts';
import { stem, tokens } from './search.ts';
import type { Tool } from './types.ts';

export type Status = 'found' | 'ambiguous' | 'possible' | 'not_found';
export interface Match { tool: Tool | Candidate; from: 'dataset' | 'github'; nameMatch: 'exact' | 'variant' | 'spelling' | 'partial' | 'owner'; fitsHint: boolean | null; why: string }
export interface LookupResult { status: Status; name: string; hint: string | null; matches: Match[]; liveProblem: string | null; live: boolean; byOwner?: boolean }

/** Words people add to say what a thing is: "blood language", "hex app". */
const KINDS: Record<string, string[]> = {
  language: ['languages'], lang: ['languages'], compiler: ['languages'], framework: ['frameworks'], library: ['frameworks', 'ui-components'], lib: ['frameworks', 'ui-components'],
  cli: ['cli-tools'], terminal: ['editors-terminals', 'cli-tools'], editor: ['editors-terminals'], ide: ['editors-terminals'], agent: ['ai-agents'], mcp: ['mcp-servers'], server: [],
  skill: ['agent-skills'], plugin: ['agent-skills'], database: ['databases'], db: ['databases'], browser: ['browsers-automation'], app: [], tool: [], repo: [], project: [], package: [],
  software: [], github: [], program: [], programming: ['languages'], dictation: ['voice-audio'], recorder: ['video-screen'], pdf: ['documents'], reader: ['documents'], model: ['local-ai'], game: ['games'], engine: [],
};
const FILLER = new Set(['the', 'a', 'an', 'new', 'called', 'named', 'by', 'from', 'that', 'this', 'some', 'thing']);

export const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}+#]/gu, '');

export function splitQuery(query: string, hint?: string): { names: string[]; name: string; hint: string | null } {
  const words = query.trim().split(/\s+/).filter((w) => !FILLER.has(w.toLowerCase()));
  const core = [...words];
  const kinds: string[] = [];
  while (core.length > 1 && core.at(-1)!.toLowerCase() in KINDS) kinds.unshift(core.pop()!.toLowerCase());
  while (core.length > 1 && core[0]!.toLowerCase() in KINDS) kinds.push(core.shift()!.toLowerCase());
  const name = core.join(' ') || query.trim();
  const hints = [...kinds, ...(hint ? [hint.trim()] : [])].filter(Boolean).join(' ');
  return { names: [...new Set([squash(name), squash(words.join(' '))])].filter(Boolean), name, hint: hints || null };
}

function nameMatch(repo: string, names: string[]): Match['nameMatch'] | null {
  const own = squash(nameOf(repo));
  if (names.includes(own)) return 'exact';
  const base = names[0]!;
  if (new RegExp(`^(${escape(base)})(lang|language|cli|app|js|ts|rs|py|go|db|ai|dev|hq|io)$`).test(own) || own === `the${base}`) return 'variant';
  const parts = nameOf(repo).toLowerCase().split(/[^\p{L}\p{N}+#]+/u);
  if (parts.includes(base) || (base.length >= 5 && own.startsWith(base))) return 'partial';
  return base.length >= 4 && own[0] === base[0] && editDistance(own, base) <= (base.length >= 8 ? 2 : 1) ? 'spelling' : null;
}

/** Edits needed to turn one word into another; swapping two neighbours counts once. */
export function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) best = Math.min(best, d[i - 2]![j - 2]! + 1);
      d[i]![j] = best;
    }
  }
  return d[a.length]![b.length]!;
}
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function fitsHint(tool: Tool | Candidate, hint: string | null): boolean | null {
  if (!hint) return null;
  const words = tokens(hint).filter((w) => !(w in KINDS && !KINDS[w]!.length) && !FILLER.has(w));
  if (!words.length) return null;
  const text = new Set(tokens(`${tool.description} ${tool.topics.join(' ').replace(/-/g, ' ')} ${tool.ecosystems.join(' ')} ${tool.repo.split('/')[0]}`).map(stem));
  return words.some((w) => (KINDS[w] ?? []).some((c) => tool.categories.includes(c)) || text.has(stem(w)));
}

const TIER = { exact: 3, variant: 2, spelling: 1.5, partial: 1, owner: 0 };
const WHY = { exact: 'exact name', variant: 'name with a common suffix', spelling: 'similar spelling', partial: 'part of the name', owner: 'made by the owner you described' };
const rank = (m: Match) => (suspiciousStars(m.tool) ? -1000 : 0) + TIER[m.nameMatch] * 100 + (m.fitsHint ? 40 : 0) + Math.log10(1 + m.tool.stars) * 5;

const reason = (match: Match['nameMatch'], from: Match['from'], fits: boolean | null) =>
  `${WHY[match]}${fits === null ? '' : fits ? ', fits the hint' : ', does not fit the hint'}; found in ${from === 'dataset' ? 'the dataset' : 'live GitHub search'}`;

export function rankMatches(tools: { tool: Tool | Candidate; from: Match['from'] }[], names: string[], hint: string | null): Match[] {
  const seen = new Set<string>();
  const out: Match[] = [];
  for (const { tool, from } of tools) {
    const key = tool.repo.toLowerCase();
    const match = nameMatch(tool.repo, names);
    if (!match || seen.has(key) || ('fork' in tool && tool.fork)) continue;
    seen.add(key);
    const fits = fitsHint(tool, hint);
    out.push({ tool, from, nameMatch: match, fitsHint: fits, why: reason(match, from, fits) });
  }
  out.sort((a, b) => rank(b) - rank(a));
  // A misspelled name often belongs to some tiny repository. A far better known near match goes first.
  const near = out.filter((m) => m.nameMatch === 'spelling').sort((a, b) => b.tool.stars - a.tool.stars)[0];
  if (near && out[0] !== near && near.fitsHint !== false && near.tool.stars >= 100 && !suspiciousStars(near.tool) && near.tool.stars >= 50 * Math.max(1, out[0]!.tool.stars)) {
    out.splice(out.indexOf(near), 1);
    out.unshift(near);
  }
  return out;
}

/** `found` needs one exact name that clearly stands out. Everything less certain says so. */
export function statusOf(matches: Match[], hint: string | null): Status {
  const [first, second] = matches;
  if (!first) return 'not_found';
  if (suspiciousStars(first.tool)) return 'possible';
  if (first.nameMatch !== 'exact') return 'possible';
  if (hint && first.fitsHint === false) return 'possible';
  if (first.tool.stars < 5) return 'possible';
  if (second?.nameMatch !== 'exact') return 'found';
  if (first.fitsHint && !second.fitsHint) return 'found';
  return first.tool.stars >= 20 * Math.max(1, second.tool.stars) ? 'found' : 'ambiguous';
}

export async function lookup(query: string, options: { hint?: string; tools: Tool[]; live: Live | null; now: Date }): Promise<LookupResult> {
  const { tools, live, now } = options;
  const direct = parseRepo(query);
  if (direct) {
    const known = tools.find((t) => t.repo.toLowerCase() === direct.toLowerCase());
    const base = { name: direct, hint: options.hint ?? null };
    if (known) return { ...base, status: 'found', matches: [{ tool: known, from: 'dataset', nameMatch: 'exact', fitsHint: null, why: 'exact owner/name' }], liveProblem: null, live: false };
    if (!live) return { ...base, status: 'not_found', matches: [], liveProblem: null, live: false };
    try {
      const found = await live.repo(direct);
      return { ...base, status: found ? 'found' : 'not_found', matches: found ? [{ tool: found.tool, from: 'github', nameMatch: 'exact', fitsHint: null, why: 'exact owner/name' }] : [], liveProblem: null, live: true };
    } catch (error) {
      return { ...base, status: 'not_found', matches: [], liveProblem: (error as Error).message, live: true };
    }
  }

  const described = splitOwner(query);
  if (described && described.what.every((w) => w in KINDS)) return byOwner(described.owner, [...described.what, options.hint ?? ''].join(' ').trim() || null, options);

  const { names, name, hint } = splitQuery(described?.what.join(' ') ?? query, [options.hint, described?.owner].filter(Boolean).join(' ') || undefined);
  const local = tools.map((tool) => ({ tool, from: 'dataset' as const }));
  const known = rankMatches(local, names, hint);
  if (!live) return { status: statusOf(known, hint), name, hint, matches: known, liveProblem: null, live: false };

  // Search syntax in the name must not change the query.
  const plain = name.replace(/[":]/g, ' ').trim();
  const queries: [string, 'stars' | undefined][] = [[`${plain} ${(hint ?? '').replace(/[":]/g, ' ')} in:name,description`.replace(/\s+/g, ' '), undefined]];
  if (known[0]?.nameMatch !== 'exact') {
    queries.push([`${plain} in:name`, undefined]);
    queries.push([`${plain} in:name created:>=${isoDay(new Date(now.getTime() - 180 * DAY_MS))}`, 'stars']);
  }
  const answers = await Promise.allSettled(queries.map(([q, sort]) => live.search(q, sort)));
  const found = answers.flatMap((a) => (a.status === 'fulfilled' ? a.value : [])).map((tool) => ({ tool, from: 'github' as const }));
  const failed = answers.find((a) => a.status === 'rejected');
  const all = rankMatches([...local, ...found], names, hint);
  return { status: statusOf(all, hint), name, hint, matches: all, liveProblem: failed ? (failed.reason as Error).message : null, live: true };
}

/** Splits "that new language from the opencode team" into what it is and who made it. */
export function splitOwner(query: string): { what: string[]; owner: string } | null {
  const m = query.trim().match(/^(.*?)\s*\b(?:(?:made|built|created) )?(?:from|by)\s+(?:the\s+)?(.+?)(?:['’]s)?(?:\s+(?:team|people|folks|guys|devs?|developers|creators?|makers?|authors?|company|org))?[?.!]*$/i);
  if (!m?.[2]) return null;
  return { what: m[1]!.toLowerCase().split(/\s+/).filter((w) => w && !FILLER.has(w)), owner: m[2] };
}

/** Finds an owner by login, or by a project they are known for, then lists their recent tools. */
async function byOwner(team: string, hint: string | null, { tools, live, now }: { tools: Tool[]; live: Live | null; now: Date }): Promise<LookupResult> {
  const wanted = squash(team);
  const ownerOf = (repo: string) => repo.split('/')[0]!;
  let problem: string | null = null;
  const search = async (q: string) => {
    if (!live) return [];
    try {
      return await live.search(q, 'stars', 30);
    } catch (error) {
      problem = (error as Error).message;
      return [];
    }
  };
  const isTheirs = (t: { repo: string }) => squash(ownerOf(t.repo)) === wanted || squash(nameOf(t.repo)) === wanted;
  const plain = team.replace(/[":]/g, ' ').trim();
  const known = [...tools, ...(await search(`${plain} in:name`))].filter(isTheirs).sort((a, b) => b.stars - a.stars)[0];
  const base = { name: team, hint, live: live !== null, byOwner: true };
  if (!known) return { ...base, status: 'not_found', matches: [], liveProblem: problem, byOwner: false };
  const owner = ownerOf(known.repo);
  let theirs: { tool: Tool | Candidate; from: Match['from'] }[] = tools.filter((t) => ownerOf(t.repo) === owner).map((tool) => ({ tool, from: 'dataset' }));
  if (!theirs.some((t) => fitsHint(t.tool, hint) !== false)) {
    theirs = [...theirs, ...(await search(`user:${owner} created:>=${isoDay(new Date(now.getTime() - 365 * DAY_MS))}`)).map((tool) => ({ tool, from: 'github' as const }))];
  }
  const why = squash(owner) === wanted ? `made by ${owner}` : `made by ${owner}, who also make ${known.repo}`;
  const matches = theirs
    .filter(({ tool }) => tool.repo !== known.repo || squash(owner) === wanted)
    .map(({ tool, from }): Match => ({ tool, from, nameMatch: 'owner', fitsHint: fitsHint(tool, hint), why }))
    .filter((m) => m.fitsHint !== false)
    .sort((a, b) => b.tool.stars - a.tool.stars);
  return { ...base, status: matches.length ? 'possible' : 'not_found', matches, liveProblem: problem };
}
