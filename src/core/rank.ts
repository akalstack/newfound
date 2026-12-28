import { ageDays, DAY_MS, isoDay } from './text.ts';
import { WINDOW_DAYS, type Growth, type Score, type Tool, type WindowId } from './types.ts';

/** First observation of a day: [ISO time, stars]. */
export type StarSnapshot = { at: string; stars: number };

type GrowthInput = Pick<Tool, 'stars' | 'createdAt' | 'updatedAt' | 'history'>;

/**
 * Best available number for one window. In order: every star since creation when the repository is
 * younger than the window, our own dated snapshots, GitHub's daily star history, and only then an average.
 */
export function computeGrowth(tool: GrowthInput, window: WindowId, snapshots: StarSnapshot[]): Growth {
  const days = WINDOW_DAYS[window];
  const now = new Date(tool.updatedAt);
  const age = ageDays(tool.createdAt, now);
  if (age <= days) return { stars: tool.stars, basis: 'since-creation', from: tool.createdAt, to: tool.updatedAt };

  const target = now.getTime() - days * DAY_MS;
  const tolerance = Math.max(0.17, days * 0.1) * DAY_MS;
  const near = snapshots
    .filter((s) => Math.abs(Date.parse(s.at) - target) <= tolerance)
    .sort((a, b) => Math.abs(Date.parse(a.at) - target) - Math.abs(Date.parse(b.at) - target))[0];
  if (near) return { stars: tool.stars - near.stars, basis: 'snapshots', from: near.at, to: tool.updatedAt };

  const h = tool.history;
  if (h && now.getTime() - Date.parse(h.fetchedAt) <= 2 * DAY_MS) {
    // The day the history was fetched is incomplete, so the window ends the day before.
    const end = Math.round((Date.parse(isoDay(new Date(h.fetchedAt))) - Date.parse(h.start)) / DAY_MS);
    if (end - days >= 0 && end <= h.days.length) {
      const at = (i: number) => isoDay(new Date(Date.parse(h.start) + i * DAY_MS));
      return { stars: h.days.slice(end - days, end).reduce((a, b) => a + b, 0), basis: 'star-history', from: at(end - days), to: at(end - 1) };
    }
  }
  return { stars: Math.round((tool.stars / age) * days), basis: 'average', from: tool.createdAt, to: tool.updatedAt };
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const round = (n: number) => Math.round(n * 10) / 10;

type ScoreInput = Pick<Tool, 'stars' | 'forks' | 'createdAt' | 'updatedAt' | 'pushedAt' | 'licence' | 'releases' | 'commits30d' | 'authors30d'>;

/** Documented in docs/ranking.md. Keep both in step. */
export function computeScore(tool: ScoreInput, window: WindowId, growth: Growth): Score {
  const now = new Date(tool.updatedAt);
  const active = Math.max(1, Math.min(WINDOW_DAYS[window], ageDays(tool.createdAt, now)));
  const pace = Math.max(0, growth.stars) / active;
  const growthPoints = 60 * clamp(Math.log10(1 + pace) / Math.log10(3001));
  const sharePoints = 15 * clamp(growth.stars / Math.max(1, tool.stars));
  const health =
    5 * clamp(tool.forks / Math.max(1, tool.stars) / 0.05) +
    5 * clamp((tool.authors30d ?? 0) / 5) +
    5 * clamp((tool.commits30d ?? 0) / 20) +
    (tool.licence ? 5 : 0) +
    ((tool.releases ?? 0) > 0 && ageDays(tool.pushedAt, now) <= 14 ? 5 : 0);

  let total = growthPoints + sharePoints + health;
  const adjustments: string[] = [];
  if (growth.basis === 'average') {
    total *= 0.85;
    adjustments.push('x0.85: growth is an average, not measured');
  }
  if (fewForks(tool)) {
    total *= 0.8;
    adjustments.push('x0.8: very few forks for the number of stars');
  }
  return { total: round(total), growth: round(growthPoints), share: round(sharePoints), health: round(health), adjustments };
}

const fewForks = (t: { stars: number; forks: number }) => t.stars >= 500 && t.forks / t.stars < 0.01;

/** Plain-language cautions worked out from the numbers, separate from what the README says. */
export function cautions(tool: ScoreInput & Pick<Tool, 'enrichedAt'>): string[] {
  const now = new Date(tool.updatedAt);
  const out: string[] = [];
  const age = ageDays(tool.createdAt, now);
  if (age < 30) out.push(`repository is ${Math.floor(age)} days old`);
  if (!tool.licence) out.push('no licence detected');
  if (tool.enrichedAt && tool.releases === 0) out.push('no releases on GitHub');
  if (tool.authors30d === 1) out.push('one commit author in the last 30 days');
  if (ageDays(tool.pushedAt, now) > 60) out.push(`last push was ${Math.floor(ageDays(tool.pushedAt, now))} days ago`);
  if (fewForks(tool)) out.push('very few forks for the number of stars; stars can be bought');
  return out;
}

export const WINDOWS = Object.keys(WINDOW_DAYS) as WindowId[];
