import { SearchIndex } from '../../core/search.ts';
import type { Tool, WindowId } from '../../core/types.ts';
import { ageOf, AGES, type Age, type BrowseData, type Row, type WindowIndex } from '../row.ts';

export const WINDOWS: WindowId[] = ['day', 'week', 'month'];
export interface Filters { q: string; category: string; ecosystem: string; age: Age | ''; window: WindowId; sort: 'rising' | 'new'; fast: boolean }
export const DEFAULTS: Filters = { q: '', category: '', ecosystem: '', age: '', window: 'week', sort: 'rising', fast: false };
export const windowIndex = (f: Filters) => WINDOWS.indexOf(f.window) as WindowIndex;
export const isDefault = (f: Filters) => (Object.keys(DEFAULTS) as (keyof Filters)[]).every((k) => f[k] === DEFAULTS[k]);

/** Reads the address. Unknown values fall back to "all", so an old link never shows an empty list. */
export function fromQuery(query: string, known: { categories: string[]; ecosystems: string[] }): Filters {
  const p = new URLSearchParams(query);
  const one = <T extends string>(key: string, allowed: readonly T[], fallback: T) => allowed.find((v) => v === p.get(key)) ?? fallback;
  return {
    q: p.get('q') ?? '', category: one('category', known.categories, ''), ecosystem: one('ecosystem', known.ecosystems, ''),
    age: one<Age | ''>('age', AGES.map((a) => a.id), ''),
    window: one('window', WINDOWS, 'week'), sort: one('sort', ['rising', 'new'] as const, 'rising'), fast: p.get('fast') === '1',
  };
}

export function toQuery(f: Filters): string {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set('q', f.q.trim());
  if (f.category) p.set('category', f.category);
  if (f.ecosystem) p.set('ecosystem', f.ecosystem);
  if (f.age) p.set('age', f.age);
  if (f.window !== DEFAULTS.window) p.set('window', f.window);
  if (f.sort !== DEFAULTS.sort) p.set('sort', f.sort);
  if (f.fast) p.set('fast', '1');
  return p.toString();
}

function toTool(row: Row, id: number): Tool {
  const score = Object.fromEntries(WINDOWS.map((w, i) => [w, { total: row.k[i] }]));
  return {
    id, repo: row.r, description: row.d, topics: row.t.split(' '), categories: row.c, ecosystems: row.e, intro: '', alternativeTo: [],
    claimsFast: row.f ? 'yes' : null, createdAt: new Date(row.b * 60_000).toISOString(), score,
  } as unknown as Tool;
}

/** Returns a search function over the fetched rows. */
export function createSearch(data: BrowseData): (f: Filters) => Row[] {
  const tools = data.rows.map(toTool);
  const index = new SearchIndex(tools);
  const now = new Date(data.updated);
  return (f) => {
    const text = f.q.trim();
    const w = windowIndex(f);
    const ids = text ? index.search(text, {}, now).map((h) => h.tool.id) : tools.map((t) => t.id);
    const rows = ids.map((id) => data.rows[id]!).filter((r) => (!f.category || r.c.includes(f.category)) && (!f.ecosystem || r.e.includes(f.ecosystem)) && (!f.age || ageOf(r.b, data.updated) === f.age) && (!f.fast || r.f));
    if (f.sort === 'new') rows.sort((a, b) => b.b - a.b);
    else if (!text) rows.sort((a, b) => b.k[w] - a.k[w]);
    return rows;
  };
}
