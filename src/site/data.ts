import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readDataset } from '../collector/store.ts';
import { categoryLabel, CATEGORY_IDS, PROJECT } from '../core/config.ts';
import { cleanLine, DAY_MS, isoDay } from '../core/text.ts';
import type { Tool } from '../core/types.ts';
import { describe } from '../core/view.ts';
import { ageOf, AGES, DAYS, type Age, type Row } from './row.ts';

/** Everything the pages and the plain files are built from. Read once per build. */
export const SITE = PROJECT.siteUrl;
export const DATA = process.env.NEWFOUND_DATA || 'data';
const data = readDataset(DATA);
if (!data) throw new Error(`No data in ${DATA}. Run npm run data:pull or npm run collect first.`);

export const updated = data.generatedAt;
export const tools = [...data.tools].sort((a, b) => b.score.week.total - a.score.week.total);

/** The last 30 days ending on the day of the data. Days we have no count for are zero. */
function lastDays(t: Tool): number[] {
  const today = Date.parse(isoDay(new Date(updated)));
  if (!t.history) return Array.from({ length: DAYS }, (_, i) => (i === DAYS - 1 ? t.stars : 0));
  const start = Date.parse(t.history.start);
  return Array.from({ length: DAYS }, (_, i) => t.history!.days[Math.round((today - (DAYS - 1 - i) * DAY_MS - start) / DAY_MS)] ?? 0);
}

function toRow(t: Tool): Row {
  const g = [t.growth.day, t.growth.week, t.growth.month] as const;
  const file = t.icon?.path && existsSync(join(DATA, t.icon.path)) ? t.icon : null;
  return {
    r: t.repo, d: cleanLine(describe(t), 160), c: t.categories, e: t.ecosystems, t: t.topics.join(' ').replace(/-/g, ' '), s: t.stars, b: Math.floor(Date.parse(t.createdAt) / 60_000),
    g: [g[0].stars, g[1].stars, g[2].stars], x: g.map((v) => Number(v.basis === 'average')) as Row['x'], k: [t.score.day.total, t.score.week.total, t.score.month.total],
    h: lastDays(t), i: file ? [file.path!, file.dark ?? '', file.tone ?? '', Number(file.source === 'avatar')] : null, l: t.maturity.map((m) => m.label), f: t.claimsFast ? 1 : 0,
  };
}

const rows = new Map(tools.map((t) => [t, toRow(t)]));
export const rowOf = (t: Tool): Row => rows.get(t)!;
export const top = (list: Tool[], count: number): Row[] => list.slice(0, count).map(rowOf);

const members = new Map(CATEGORY_IDS.map((id) => [id, tools.filter((t) => t.categories.includes(id))]));
export const inCategory = (id: string): Tool[] => members.get(id) ?? [];
export interface CategoryCount { id: string; label: string; count: number }
export const categories: CategoryCount[] = CATEGORY_IDS.map((id) => ({ id, label: categoryLabel(id), count: inCategory(id).length })).filter((c) => c.count);
export const labels: Record<string, string> = Object.fromEntries(categories.map((c) => [c.id, c.label]));

/** Tools of one age, best score first. */
export const ofAge = (age: Age): Tool[] => tools.filter((t) => ageOf(rowOf(t).b, updated) === age);
export interface AgeCount { age: Age; count: number }
export const ages: AgeCount[] = AGES.map((a) => ({ age: a.id, count: ofAge(a.id).length }));
/** The last created tool of a list. */
export const newestOf = (list: Tool[]): Row => list.map(rowOf).reduce((a, b) => (b.b > a.b ? b : a));

/** Only pages with enough of their own content are offered to search engines. */
export const worthIndexing = (t: Tool) => t.stars >= 500 && t.description.length >= 30 && t.intro.length >= 120 && t.start !== null;
export const categoryIndexed = (c: Pick<CategoryCount, 'id' | 'count'>) => c.id !== 'other' && c.count >= 3;
