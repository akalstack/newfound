import { CATEGORY_IDS, ECOSYSTEMS, REPO_URL } from './config.ts';
import { suspiciousStars } from './exclude.ts';
import { Live, type Candidate } from './live.ts';
import { lookup } from './lookup.ts';
import { matches, replaces, SearchIndex, trending, type Filters } from './search.ts';
import { loadData, type Loaded } from './source.ts';
import { DAY_MS, formatAge, isoDay, nameOf, parseRepo } from './text.ts';
import { WINDOW_DAYS, type Tool, type WindowId } from './types.ts';
import { brief, compact, full, NOTICE, type Json } from './view.ts';

interface Options { load?: () => Promise<Loaded>; live?: Live; now?: () => Date }

/** The five questions Newfound answers. The skill script and the MCP server are thin shells over this. */
export class Service {
  private cached: { at: number; loaded: Loaded; index: SearchIndex | null } | null = null;
  private load: () => Promise<Loaded>;
  private live: Live;
  private now: () => Date;

  constructor(options: Options = {}) {
    this.load = options.load ?? (() => loadData());
    this.live = options.live ?? new Live();
    this.now = options.now ?? (() => new Date());
  }

  private async state() {
    if (!this.cached || Date.now() - this.cached.at > 15 * 60_000 || !this.cached.loaded.data) {
      this.cached = { at: Date.now(), loaded: await this.load(), index: null };
    }
    return this.cached;
  }

  private async envelope(): Promise<{ tools: Tool[]; head: Json }> {
    const { loaded } = await this.state();
    const now = this.now();
    const updated = loaded.data?.generatedAt ?? null;
    const old = updated !== null && now.getTime() - Date.parse(updated) > DAY_MS;
    return {
      tools: loaded.data?.tools ?? [],
      head: {
        checked_at: now.toISOString(),
        data_updated_at: updated,
        data_age: updated ? formatAge(updated, now) : null,
        ...(loaded.problem ? { data_problem: loaded.problem } : {}),
        ...(old ? { data_warning: 'The data is more than a day old, so newer tools may be missing. lookup_tool also searches GitHub live.' } : {}),
        notice: NOTICE,
      },
    };
  }

  async lookup(args: { name: string; hint?: string; live?: boolean; limit?: number }): Promise<Json> {
    const { tools, head } = await this.envelope();
    const now = this.now();
    const result = await lookup(args.name, { tools, now, live: args.live === false ? null : this.live, ...(args.hint ? { hint: args.hint } : {}) });
    const sameName = result.matches.filter((m) => m.nameMatch === 'exact');
    const advice = result.byOwner
      ? 'Matched by who made it, not by name. Offer the first result as your best match and let the user confirm.'
      : {
          found: sameName.length > 1
            ? `The first result stands out, but ${sameName.length - 1} other repositories share the name. Check that it fits what the user said.`
            : 'One repository has this name and stands out.',
          ambiguous: 'Several repositories share this name and none clearly stands out. Show the candidates and ask the user which one they mean.',
          possible: 'No certain match. Offer these as possibilities, not as the answer.',
          not_found: result.liveProblem ? 'Not in the data, and the live GitHub search failed. This does not mean the tool does not exist.' : 'No repository with this name was found. Say so; do not guess. It may be hosted elsewhere or spelled differently.',
        }[result.status];
    return compact({
      ...head, status: result.status, searched_name: result.name, hint: result.hint, advice, searched_github_live: result.live, live_problem: result.liveProblem,
      candidates: result.matches.slice(0, args.limit ?? 4).map((m) => brief(m.tool, now, 'week', m.why)),
    });
  }

  async search(args: Filters & { query: string; limit?: number }): Promise<Json> {
    const filters = checkFilters(args);
    const { tools, head } = await this.envelope();
    const now = this.now();
    const state = await this.state();
    state.index ??= new SearchIndex(tools);
    const hits = state.index.search(args.query, filters, now).slice(0, args.limit ?? 6);
    if (hits.length) return { ...head, source: 'dataset', results: hits.map((h) => brief(h.tool, now, 'week', h.why)) };

    const since = isoDay(new Date(now.getTime() - Math.min(filters.maxAgeDays ?? 365, 3650) * DAY_MS));
    try {
      const found = (await this.live.search(`${args.query.replace(/[":]/g, ' ')} created:>=${since}`, 'stars', 30))
        .filter((c) => !c.fork && !c.archived && !suspiciousStars(c) && (!filters.category || c.categories.includes(filters.category)) && (!filters.ecosystem || c.ecosystems.includes(filters.ecosystem)) && (!filters.claimsFast || c.claimsFast !== null));
      return { ...head, source: 'live GitHub search, because the dataset had no match', results: found.slice(0, args.limit ?? 6).map((c) => brief(c, now, 'week')) };
    } catch (error) {
      return { ...head, source: 'dataset', live_problem: (error as Error).message, results: [] };
    }
  }

  async trending(args: Filters & { window?: WindowId; limit?: number }): Promise<Json> {
    const filters = checkFilters(args);
    const { tools, head } = await this.envelope();
    const window = args.window ?? 'week';
    const found = trending(tools, window, filters, this.now());
    return { ...head, window_days: WINDOW_DAYS[window], matching_tools: found.length, ranking: `${REPO_URL}/blob/main/docs/ranking.md`, results: found.slice(0, args.limit ?? 8).map((t) => brief(t, this.now(), window)) };
  }

  async get(args: { repo: string }): Promise<Json> {
    const { tools, head } = await this.envelope();
    const now = this.now();
    const repo = parseRepo(args.repo);
    if (!repo) return { ...head, status: 'invalid', advice: 'Give owner/name or a GitHub URL. For a bare name, call lookup_tool first.' };
    const known = tools.find((t) => t.repo.toLowerCase() === repo.toLowerCase());
    if (known) return { ...head, status: 'found', source: 'dataset', tool: full(known, known.start, now) };
    try {
      const live = await this.live.repo(repo);
      if (!live) return { ...head, status: 'not_found', advice: `GitHub has no public repository ${repo}.` };
      return { ...head, status: 'found', source: 'live GitHub request; not in the dataset, so there is no measured growth', tool: full(live.tool, live.start, now) };
    } catch (error) {
      return { ...head, status: 'unknown', live_problem: (error as Error).message, advice: 'Not in the data, and GitHub could not be asked.' };
    }
  }

  async alternatives(args: { tool: string; ecosystem?: string; limit?: number }): Promise<Json> {
    const { ecosystem } = checkFilters(args.ecosystem ? { ecosystem: args.ecosystem } : {});
    const { tools, head } = await this.envelope();
    const now = this.now();
    const limit = args.limit ?? 5;
    const name = nameOf(parseRepo(args.tool) ?? args.tool).trim();
        const pool = tools.filter((t) => matches(t, ecosystem ? { ecosystem } : {}, now) && t.repo.toLowerCase() !== args.tool.toLowerCase());
    const byScore = (a: Tool, b: Tool) => b.score.week.total - a.score.week.total;
    const stated = pool.filter((t) => replaces(t, name)).sort(byScore);

    // Work out what the named tool is, so that similar tools can be offered as a weaker second group.
    let reference: Tool | Candidate | null = null;
    let problem: string | null = null;
    const found = await lookup(args.tool, { tools, now, live: this.live });
    problem = found.liveProblem;
    if (found.status === 'found') reference = found.matches[0]!.tool;
    const statedSet = new Set(stated.map((t) => t.repo));
    const topicUse = new Map<string, number>();
    for (const t of tools) for (const topic of t.topics) topicUse.set(topic, (topicUse.get(topic) ?? 0) + 1);
    const similar = reference
      ? pool
          .filter((t) => !statedSet.has(t.repo) && t.createdAt > reference.createdAt && t.repo !== reference.repo && t.categories.some((c) => c !== 'other' && reference.categories.includes(c)))
          .map((t) => {
            const shared = t.topics.filter((x) => reference.topics.includes(x));
            // Rare shared topics say more than common ones such as "ai" or "rust".
            return { t, shared, value: shared.reduce((sum, x) => sum + 1 / Math.log2(2 + (topicUse.get(x) ?? 1)), 0) };
          })
          .filter((x) => x.shared.length >= 2)
          .sort((a, b) => b.value - a.value || byScore(a.t, b.t))
      : [];
    return {
      ...head,
      reference: reference ? { repo: reference.repo, created: isoDay(new Date(reference.createdAt)), categories: reference.categories } : null,
      ...(problem ? { live_problem: problem } : {}),
      stated_alternatives: stated.slice(0, limit).map((t) => brief(t, now, 'week', `project says it replaces ${t.alternativeTo.join(', ')}`)),
      similar_newer_tools: similar.slice(0, limit).map(({ t, shared }) => brief(t, now, 'week', `shares topics ${shared.slice(0, 4).join(', ')}; not verified as a replacement`)),
      advice: stated.length + similar.length ? 'Newer does not mean better. Compare limits, licence and activity before recommending a switch.' : 'No newer alternative is in the data. Try search_new_tools with the need in plain words.',
    };
  }
}

function checkFilters(f: Filters): Filters {
  const ecosystem = f.ecosystem?.trim().toLowerCase();
  if (f.category && !CATEGORY_IDS.includes(f.category)) throw new Error(`Unknown category "${f.category}". Use one of: ${CATEGORY_IDS.join(', ')}`);
  if (ecosystem && !ECOSYSTEMS.some(([id]) => id === ecosystem)) throw new Error(`Unknown ecosystem "${ecosystem}". Use one of: ${ECOSYSTEMS.map(([id]) => id).join(', ')}`);
  return { ...f, ...(ecosystem ? { ecosystem } : {}) };
}
