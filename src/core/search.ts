import MiniSearch, { type Query } from 'minisearch';
import { categoryLabel, SYNONYM_GROUPS } from './config.ts';
import { ageDays, nameOf } from './text.ts';
import type { Tool, WindowId } from './types.ts';

const STOP = new Set('a an and any app are as at be by can for free from good i in is it like me my need new of on open or program some source software that the thing to tool tools use want which with'.split(' '));
const SPEED = new Set(['fast', 'faster', 'fastest', 'quick', 'speedy', 'performant']);

/** Light stemming, so recorder, recording and record meet. */
export function stem(word: string): string {
  let w = word.toLowerCase();
  if (w.length > 4) w = w.replace(/(ings|ing|ers|er|ors|or|ed|es|s)$/, (m) => (w.length - m.length >= 3 ? '' : m));
  return w;
}
export const tokens = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}+#.]+/u).map((t) => t.replace(/^\.+|\.+$/g, '')).filter(Boolean);

export interface Filters { category?: string; ecosystem?: string; maxAgeDays?: number; claimsFast?: boolean }

export function matches(tool: Tool, f: Filters, now: Date): boolean {
  return (
    (!f.category || tool.categories.includes(f.category)) &&
    (!f.ecosystem || tool.ecosystems.includes(f.ecosystem.toLowerCase())) &&
    (!f.maxAgeDays || ageDays(tool.createdAt, now) <= f.maxAgeDays) &&
    (!f.claimsFast || tool.claimsFast !== null)
  );
}

export function trending(tools: Tool[], window: WindowId, f: Filters, now: Date): Tool[] {
  return tools.filter((t) => matches(t, f, now)).sort((a, b) => b.score[window].total - a.score[window].total || a.id - b.id);
}

export interface SearchHit { tool: Tool; why: string }

export class SearchIndex {
  private index: MiniSearch;
  private byId: Map<number, Tool>;

  constructor(tools: Tool[]) {
    this.byId = new Map(tools.map((t) => [t.id, t]));
    this.index = new MiniSearch({
      fields: ['name', 'description', 'topics', 'categories', 'intro', 'owner', 'ecosystems'],
      tokenize: tokens,
      processTerm: (t) => (STOP.has(t) ? null : stem(t)),
    });
    this.index.addAll(tools.map((t) => ({
      id: t.id, name: `${nameOf(t.repo)} ${nameOf(t.repo).replace(/[-_.]/g, ' ')}`, owner: t.repo.split('/')[0], description: t.description,
      topics: t.topics.join(' ').replace(/-/g, ' '), categories: t.categories.map(categoryLabel).join(' '), intro: t.intro, ecosystems: t.ecosystems.join(' '),
    })));
  }

  search(text: string, f: Filters, now: Date): SearchHit[] {
    const product = replacedProduct(text);
    if (product) {
      const stated = trending([...this.byId.values()].filter((t) => replaces(t, product)), 'week', f, now);
      if (stated.length) return stated.map((tool) => ({ tool, why: `project says it replaces ${tool.alternativeTo.join(', ')}` }));
    }
    return this.byWords(text, f, now);
  }

  private byWords(text: string, f: Filters, now: Date): SearchHit[] {
    const lower = ` ${tokens(text).join(' ')} `;
    const wantsSpeed = tokens(text).some((t) => SPEED.has(t));
    const phrases: string[][] = [];
    let rest = lower;
    for (const group of SYNONYM_GROUPS) {
      // Longest first, so "screen recorder" wins over "screen".
      const hit = [...group].sort((a, b) => b.length - a.length).find((g) => rest.includes(` ${g} `) || rest.includes(` ${g}s `));
      if (hit) {
        phrases.push(group);
        rest = rest.replace(new RegExp(` ${hit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s? `), ' ');
      }
    }
    const single = tokens(rest).filter((t) => !STOP.has(t) && !SPEED.has(t));
    const parts: Query[] = [
      ...phrases.map((group) => ({ combineWith: 'OR' as const, queries: group.map((g) => ({ combineWith: 'AND' as const, queries: tokens(g) })) })),
      ...single,
    ];
    if (!parts.length) return wantsSpeed ? trending([...this.byId.values()], 'week', { ...f, claimsFast: true }, now).map((tool) => ({ tool, why: 'project says it is fast' })) : [];

    const run = (combineWith: 'AND' | 'OR') =>
      this.index.search({ combineWith, queries: parts }, {
        boost: { name: 4, description: 3, topics: 2, categories: 1.5, owner: 1, ecosystems: 1 },
        prefix: (term) => term.length > 3,
        fuzzy: (term) => (term.length > 6 ? 0.15 : false),
      });
    const rank = (hits: ReturnType<typeof run>, partial: boolean) =>
      hits
        .map((h) => ({ tool: this.byId.get(h.id as number)!, relevance: h.score, why: `${partial ? 'partly ' : ''}matches ${[...new Set(h.queryTerms)].slice(0, 5).join(', ')} in ${[...new Set(Object.values(h.match).flat())].join(', ')}` }))
        .filter((h) => matches(h.tool, f, now))
        .map((h) => ({ ...h, value: h.relevance * (0.6 + 0.4 * (h.tool.score.week.total / 100)) * (wantsSpeed && h.tool.claimsFast ? 1.3 : 1) }))
        .sort((a, b) => b.value - a.value)
        .map(({ tool, why }) => ({ tool, why }));

    const full = rank(run('AND'), false);
    if (full.length >= 5 || parts.length === 1) return full;
    const seen = new Set(full.map((h) => h.tool.id));
    return [...full, ...rank(run('OR'), true).filter((h) => !seen.has(h.tool.id)).slice(0, 10)];
  }
}

const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}+#]+/u).filter(Boolean);
/** "obs" matches "obs studio" and the reverse; "notion" does not match "motion". */
export function sameProduct(a: string, b: string): boolean {
  const [x, y] = [words(a), words(b)];
  if (!x.length || !y.length) return false;
  if (x.join('') === y.join('')) return true;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return short.every((w, i) => w === long[i]);
}
export const replaces = (tool: Tool, name: string) => tool.alternativeTo.some((alt) => sameProduct(alt, name));

/** The product in "alternative to OBS", "OBS alternative", "faster than OBS" or "like OBS". */
export function replacedProduct(text: string): string | null {
  const m =
    text.match(/\b(?:alternatives?|replacements?) (?:to|for|of) (?:the )?(.+)$/i) ?? text.match(/\b(?:faster|better|lighter|smaller|newer) than (.+)$/i) ??
    text.match(/^(?:an? |some )?(?:(?:fast(?:er)?|better|lighter|newer|new|modern|free|open[- ]source|good)\s+)*(.+?)\s+(?:alternatives?|replacements?)\b/i);
  return m?.[1]?.replace(/\b(in|for|on|that|which|with)\b.*$/i, '').replace(/[?.!]+$/, '').trim() || null;
}
