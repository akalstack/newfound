import { DAY_MS } from '../core/text.ts';
import type { SearchItem, SearchPage } from './github.ts';

export interface Tier { maxAgeDays: number; minStars: number }
type Search = (q: string, page: number) => Promise<SearchPage>;

const stamp = (ms: number) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');

export const floorFor = (tiers: Tier[], ageDays: number) =>
  tiers.find((t) => ageDays <= t.maxAgeDays)?.minStars ?? Infinity;

/**
 * Every repository matching `extra` created in [from, to]. GitHub returns at most 1,000 results per
 * query, so a larger range is split in half by creation time, then by stars once it is an hour long.
 */
export async function sweep(
  search: Search, from: number, to: number, stars: { min: number; max?: number }, extra = '', onWarn: (m: string) => void = () => {},
): Promise<SearchItem[]> {
  const starQuery = stars.max === undefined ? `stars:>=${stars.min}` : `stars:${stars.min}..${stars.max}`;
  const q = `created:${stamp(from)}..${stamp(to)} ${starQuery} archived:false ${extra}`.trim();
  let first = await search(q, 1);
  if (first.incomplete_results) first = await search(q, 1);
  if (first.total_count > 1000 || first.incomplete_results) {
    if (to - from > 3_600_000) {
      const middle = Math.floor((from + to) / 2000) * 1000;
      return [
        ...(await sweep(search, from, middle, stars, extra, onWarn)),
        ...(await sweep(search, middle + 1000, to, stars, extra, onWarn)),
      ];
    }
    const top = stars.max ?? Math.max(stars.min + 1, first.items[0]?.stargazers_count ?? stars.min + 1);
    if (first.total_count > 1000 && top > stars.min) {
      const middle = Math.floor(Math.sqrt(Math.max(1, stars.min) * top));
      return [
        ...(await sweep(search, from, to, { min: stars.min, max: middle }, extra, onWarn)),
        ...(await sweep(search, from, to, stars.max === undefined ? { min: middle + 1 } : { min: middle + 1, max: stars.max }, extra, onWarn)),
      ];
    }
    onWarn(`Partial results for: ${q}`);
  }
  const items = [...first.items];
  const pages = Math.min(10, Math.ceil(first.total_count / 100));
  for (let page = 2; page <= pages; page++) items.push(...(await search(q, page)).items);
  return items;
}

export async function discover(
  search: Search, tiers: Tier[], watched: { orgs: string[]; minStars: number }, now: number, onWarn: (m: string) => void,
): Promise<{ items: Map<number, SearchItem>; watchedIds: Set<number> }> {
  const items = new Map<number, SearchItem>();
  let to = now;
  for (const tier of tiers) {
    const from = now - tier.maxAgeDays * DAY_MS;
    for (const item of await sweep(search, from, to, { min: tier.minStars }, '', onWarn)) items.set(item.id, item);
    to = from;
  }
  const watchedIds = new Set<number>();
  const oldest = now - tiers.at(-1)!.maxAgeDays * DAY_MS;
  // A query may hold only a few qualifiers, so organisations go in small groups.
  for (let i = 0; i < watched.orgs.length; i += 5) {
    const orgs = watched.orgs.slice(i, i + 5).map((o) => `org:${o}`).join(' ');
    for (const item of await sweep(search, oldest, now, { min: watched.minStars }, orgs, onWarn)) {
      items.set(item.id, item);
      watchedIds.add(item.id);
    }
  }
  return { items, watchedIds };
}
