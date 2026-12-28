import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CATEGORIES, categoryLabel, PROJECT, REPO_URL } from '../core/config.ts';
import { ageDays, escapeMarkdown, formatAge, repoUrl } from '../core/text.ts';
import { describe } from '../core/view.ts';
import type { Growth, Tool, WindowId } from '../core/types.ts';

const n = (value: number) => value.toLocaleString('en-US');
const day = (iso: string) => iso.slice(0, 10);
const minute = (iso: string) => `${iso.slice(0, 16).replace('T', ' ')} UTC`;

const TITLES: Record<string, string> = Object.fromEntries([...CATEGORIES.map((c) => c.id), 'other'].map((id) => [id, `new-${id}`]));
export const listFile = (category: string) => `${TITLES[category] ?? 'new-other'}.md`;

export function growthCell(g: Growth): string {
  const sign = g.stars >= 0 ? '+' : '−';
  const amount = `${sign}${n(Math.abs(g.stars))}`;
  return g.basis === 'average' ? `about ${amount} (estimate)` : amount;
}

export function table(tools: Tool[], window: WindowId, now: Date): string {
  const label = { day: '24 h', week: '7 days', month: '30 days' }[window];
  return [
    `| Tool | What it does | Stars | Gained in ${label} | Age | Known limits |`,
    '| --- | --- | ---: | ---: | ---: | --- |',
    ...tools.map((t) => {
      const limits = [...t.maturity.map((m) => `README: ${m.label}`), ...(t.licence ? [] : ['no licence detected'])];
      return `| [${escapeMarkdown(t.repo)}](${repoUrl(t.repo)}) | ${escapeMarkdown(describe(t), 140) || 'No description'} | ${n(t.stars)} | ${growthCell(t.growth[window])} | ${formatAge(t.createdAt, now)} | ${limits.slice(0, 3).join(', ')} |`;
    }),
  ].join('\n');
}

const by = (window: WindowId) => (a: Tool, b: Tool) => b.score[window].total - a.score[window].total || a.id - b.id;
const footer = `\nDescriptions are each project's own words. Growth is measured unless it says estimate. [How the ranking works](${REPO_URL}/blob/main/docs/ranking.md).\n`;
export const inCategory = (tools: Tool[], id: string) => tools.filter((t) => t.categories[0] === id || (id !== 'other' && t.categories.includes(id)));

export function newestTools(tools: Tool[], now: Date): Tool[] {
  const pace = (t: Tool) => t.stars / Math.max(2 / 24, ageDays(t.createdAt, now));
  return tools.filter((t) => ageDays(t.createdAt, now) <= 2).sort((a, b) => pace(b) - pace(a));
}

export function renderLists(tools: Tool[], now: Date): Map<string, string> {
  const files = new Map<string, string>();
  const updated = `Updated ${minute(now.toISOString())}.`;
  const week = [...tools].sort(by('week'));
  files.set('trending-this-week.md', `# Trending new GitHub tools this week\n\n${updated} Repositories created in the last year, ranked by recent growth and project health.\n\n${table(week.slice(0, 100), 'week', now)}\n${footer}`);
  files.set('created-in-the-last-48-hours.md', `# New GitHub tools created in the last 48 hours\n\n${updated} Ranked by stars per hour since creation. Very new projects are the least proven.\n\n${table(newestTools(tools, now).slice(0, 100), 'day', now)}\n${footer}`);
  const index: string[] = [];
  for (const id of [...CATEGORIES.map((c) => c.id), 'other']) {
    const members = inCategory(week, id);
    if (!members.length) continue;
    const label = categoryLabel(id);
    files.set(listFile(id), `# New and trending GitHub tools: ${label}\n\n${updated} The top ${Math.min(100, members.length)} of ${n(members.length)}, ranked by the last 7 days.\n\n${table(members.slice(0, 100), 'week', now)}\n${footer}`);
    index.push(`| [${label}](${listFile(id)}) | ${n(members.length)} | ${members.slice(0, 3).map((t) => `[${escapeMarkdown(t.repo)}](${repoUrl(t.repo)})`).join(', ')} |`);
  }
  files.set('README.md', `# New and trending GitHub tools by category\n\n${updated} ${n(tools.length)} tools, all created in the last year.\n\n- [Trending this week](trending-this-week.md)\n- [Created in the last 48 hours](created-in-the-last-48-hours.md)\n\n| Category | Tools | Rising fastest |\n| --- | ---: | --- |\n${index.join('\n')}\n\nA tool can be in up to three categories. Wrong category? [Fix it by pull request](${REPO_URL}/blob/main/CONTRIBUTING.md).\n`);
  return files;
}

export function writeLists(dir: string, tools: Tool[], now: Date) {
  const folder = join(dir, 'lists');
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  for (const [name, text] of renderLists(tools, now)) writeFileSync(join(folder, name), text);
  writeFileSync(join(dir, 'README.md'), `# ${PROJECT.displayName} data\n\nThis branch is written by the collector and holds one commit that is replaced on every run. Do not edit it.\n\n- [lists/](lists/README.md): readable lists by category\n- index.json: where everything is, for programs and agents
- trending.json, new.json, categories/, names/: small JSON files
- tools.json: every tool with its signals\n- snapshots/: dated star counts\n- excluded.json: repositories left out, with the reason\n- meta.json: numbers from the last run\n`);
}

export const README_START = '<!-- rising:start -->';
export const README_END = '<!-- rising:end -->';

/** Replaces the generated block in the main README. */
export function updateReadme(readme: string, tools: Tool[], generatedAt: string): string {
  const now = new Date(generatedAt);
  const start = readme.indexOf(README_START);
  const end = readme.indexOf(README_END);
  if (start < 0 || end < start) throw new Error('README is missing the rising markers');
  const top = [...tools].sort(by('week')).slice(0, 10);
  const base = `${REPO_URL}/blob/${PROJECT.dataBranch}/lists`;
  const links = [...CATEGORIES.map((c) => c.id), 'other'].filter((id) => inCategory(tools, id).length).map((id) => `[${categoryLabel(id)}](${base}/${listFile(id)})`);
  const block = `${README_START}\nAs of ${day(generatedAt)}, from ${n(tools.length)} tools. This block is refreshed once a day; the linked lists are refreshed on every run.\n\n${table(top, 'week', now)}\n\nMore: [trending this week](${base}/trending-this-week.md), [created in the last 48 hours](${base}/created-in-the-last-48-hours.md), [all categories](${base}/README.md).\n\nBy category: ${links.join(', ')}.\n`;
  return readme.slice(0, start) + block + readme.slice(end);
}
