import { expect, test } from 'vitest';
import { dailySeries } from '../src/collector/enrich.ts';
import { keepSnapshot, slotName } from '../src/collector/store.ts';
import { computeGrowth, computeScore } from '../src/core/rank.ts';
import { NOW, tool } from './fixtures.ts';

const old = { createdAt: '2026-10-01T12:00:00Z', stars: 1000 };

test('younger than the window: every star counts, and it is not an estimate', () => {
  expect(computeGrowth(tool('a/b', { createdAt: '2026-12-26T00:00:00Z', stars: 90 }), 'week', [])).toMatchObject({ stars: 90, basis: 'since-creation' });
});
test('without history the number is an average and says so', () => {
  expect(computeGrowth(tool('a/b', old), 'week', [])).toMatchObject({ basis: 'average', stars: Math.round((1000 / 88) * 7) });
});
test('a snapshot near the start of the window is used, one far away is not', () => {
  const t = tool('a/b', old);
  expect(computeGrowth(t, 'week', [{ at: '2026-12-21T13:00:00Z', stars: 700 }])).toMatchObject({ basis: 'snapshots', stars: 300, from: '2026-12-21T13:00:00Z' });
  expect(computeGrowth(t, 'day', [{ at: '2026-12-27T00:00:00Z', stars: 700 }]).basis).toBe('average');
});
test('star history counts whole days and leaves out today', () => {
  const history = { fetchedAt: NOW.toISOString(), start: '2026-12-20', days: [1, 1, 10, 10, 10, 10, 10, 10, 999] };
  expect(computeGrowth(tool('a/b', { ...old, history }), 'week', [])).toEqual({ stars: 61, basis: 'star-history', from: '2026-12-21', to: '2026-12-27' });
  expect(computeGrowth(tool('a/b', { ...old, history: { ...history, fetchedAt: '2026-12-24T00:00:00Z' } }), 'week', []).basis).toBe('average');
});
test('weekly rows become one daily series ending today', () => {
  const week = Date.parse('2026-12-27T00:00:00Z') / 1000;
  expect(dailySeries([{ week, total: 8, days: [5, 3, 0, 0, 0, 0, 0] }, { week: week - 604800, total: 7, days: [1, 1, 1, 1, 1, 1, 1] }], NOW)).toEqual({ start: '2026-12-20', days: [1, 1, 1, 1, 1, 1, 1, 5, 3] });
});
test('estimates and lopsided stars lower the score', () => {
  const t = tool('a/b', old);
  const measured = computeScore(t, 'week', { stars: 80, basis: 'star-history', from: '', to: '' });
  const guessed = computeScore(t, 'week', { stars: 80, basis: 'average', from: '', to: '' });
  expect(guessed.total).toBeCloseTo(measured.total * 0.85, 0);
  expect(computeScore({ ...t, forks: 1 }, 'week', { stars: 80, basis: 'star-history', from: '', to: '' }).adjustments).toHaveLength(1);
});
test('snapshots thin out with age', () => {
  expect(slotName(new Date('2026-12-28T13:59:00Z'))).toBe('2026-12-28T12');
  expect(keepSnapshot('2026-12-26T06', NOW)).toBe(true);
  expect(keepSnapshot('2026-12-20T06', NOW)).toBe(false);
  expect(keepSnapshot('2026-12-20T00', NOW)).toBe(true);
  expect([keepSnapshot('2026-10-05T00', NOW), keepSnapshot('2026-10-06T00', NOW)]).toEqual([true, false]);
});
