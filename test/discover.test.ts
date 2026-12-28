import { expect, test } from 'vitest';
import { discover, floorFor, sweep } from '../src/collector/discover.ts';
import type { SearchItem } from '../src/collector/github.ts';

const HOUR = 3_600_000;
const start = Date.parse('2026-12-01T00:00:00Z');

/** Behaves like GitHub search: filters by the query and never returns more than 1,000 results. */
function fake(items: { id: number; created: number; stars: number }[], queries: string[] = []) {
  return async (q: string, page: number) => {
    queries.push(q);
    if (page > 10) throw new Error('GitHub refuses results past 1,000');
    const [, from, to] = q.match(/created:(\S+)\.\.(\S+)/)!;
    const range = q.match(/stars:(\d+)\.\.(\d+)/);
    const min = Number(range?.[1] ?? q.match(/stars:>=(\d+)/)![1]);
    const max = Number(range?.[2] ?? Infinity);
    const hits = items.filter((i) => i.created >= Date.parse(from!) && i.created <= Date.parse(to!) && i.stars >= min && i.stars <= max).sort((a, b) => b.stars - a.stars);
    return { total_count: hits.length, incomplete_results: false, items: hits.slice((page - 1) * 100, page * 100).map((i) => ({ id: i.id, stargazers_count: i.stars }) as SearchItem) };
  };
}

test('splits by date until every result is reachable', async () => {
  const items = Array.from({ length: 3500 }, (_, i) => ({ id: i, created: start + i * 60_000, stars: 10 + (i % 50) }));
  const found = await sweep(fake(items), start, start + 72 * HOUR, { min: 10 });
  expect(new Set(found.map((f) => f.id)).size).toBe(3500);
});
test('splits by stars when a single hour is still too full', async () => {
  const items = Array.from({ length: 2400 }, (_, i) => ({ id: i, created: start + 1000, stars: 10 + i }));
  const found = await sweep(fake(items), start, start + HOUR, { min: 10 });
  expect(new Set(found.map((f) => f.id)).size).toBe(2400);
});
test('no discovery query narrows by language, topic or category', async () => {
  const queries: string[] = [];
  await discover(fake([], queries), [{ maxAgeDays: 1, minStars: 10 }, { maxAgeDays: 7, minStars: 50 }], { orgs: ['anomalyco'], minStars: 5 }, start, () => {});
  expect(queries.join(' ')).not.toMatch(/language:|topic:/);
  expect(queries.at(-1)).toContain('org:anomalyco');
});
test('the floor rises with age', () => {
  const tiers = [{ maxAgeDays: 1, minStars: 10 }, { maxAgeDays: 7, minStars: 50 }];
  expect([floorFor(tiers, 0.5), floorFor(tiers, 3), floorFor(tiers, 9)]).toEqual([10, 50, Infinity]);
});
