import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { build } from 'esbuild';
import { readDataset } from '../collector/store.ts';
import { categoryLabel, RAW_DATA_URL } from '../core/config.ts';
import { cleanLine, DAY_MS, isoDay } from '../core/text.ts';
import type { Tool } from '../core/types.ts';
import { describe } from '../core/view.ts';
import { HEADERS } from './headers.ts';
import { browse, category, categoryIds, home, notFound, SITE, toolPage, worthIndexing, type Context } from './pages.ts';
import { DAYS, type BrowseData, type Row } from './row.ts';

const DATA = process.env.NEWFOUND_DATA || 'data';
const OUT = 'site-dist';
const FONTS = 'node_modules/@fontsource-variable/plus-jakarta-sans/files';
const data = readDataset(DATA);
if (!data) throw new Error(`No data in ${DATA}. Run npm run data:pull or npm run collect first.`);
const updated = data.generatedAt;

const write = (path: string, text: string | Buffer) => {
  mkdirSync(dirname(join(OUT, path)), { recursive: true });
  writeFileSync(join(OUT, path), text);
};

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

rmSync(OUT, { recursive: true, force: true });
await build({ entryPoints: ['src/site/client/browse.ts', 'src/site/client/setup.ts'], outdir: join(OUT, 'assets'), bundle: true, minify: true, format: 'esm', target: 'es2022', logLevel: 'warning' });
await build({ entryPoints: ['src/site/style.css'], outdir: join(OUT, 'assets'), minify: true, bundle: true, external: ['*.woff2'], logLevel: 'warning' });
cpSync(join(FONTS, 'plus-jakarta-sans-latin-wght-normal.woff2'), join(OUT, 'assets/jakarta-latin.woff2'));
cpSync(join(FONTS, 'plus-jakarta-sans-latin-ext-wght-normal.woff2'), join(OUT, 'assets/jakarta-latin-ext.woff2'));

const tools = [...data.tools].sort((a, b) => b.score.week.total - a.score.week.total);
const rows = new Map(tools.map((t) => [t, toRow(t)]));
const members = new Map(categoryIds.map((id) => [id, tools.filter((t) => t.categories.includes(id))]));
const version = createHash('sha256').update(['browse.js', 'setup.js', 'style.css'].map((f) => readFileSync(join(OUT, 'assets', f), 'utf8')).join()).digest('hex').slice(0, 10);
const categories = categoryIds.map((id) => ({ id, label: categoryLabel(id), count: members.get(id)!.length })).filter((c) => c.count);
const ctx: Context = { updated, labels: Object.fromEntries(categories.map((c) => [c.id, c.label])), categories, total: tools.length, version };
const top = (list: Tool[], count: number) => list.slice(0, count).map((t) => rows.get(t)!);

const blood = tools.find((t) => t.repo === 'anomalyco/blood');
write('index.html', home(top(tools, 20), blood ? { row: rows.get(blood)!, tool: blood } : null, ctx));
write('browse/index.html', browse(top(tools, 40), ctx));
for (const c of categories) write(`category/${c.id}/index.html`, category(c.id, top(members.get(c.id)!, 60), c.count, ctx));
for (const t of tools) {
  const similar = members.get(t.categories[0]!)!.filter((o) => o !== t).slice(0, 4);
  write(`tool/${t.repo}/index.html`, toolPage(t, rows.get(t)!, t.categories[0] === 'other' ? [] : top(similar, 4), ctx));
}
write('404.html', notFound(ctx));
write('browse.json', JSON.stringify({ updated, labels: ctx.labels, rows: tools.map((t) => rows.get(t)!) } satisfies BrowseData));

for (const path of ['index.json', 'trending.json', 'new.json', 'tools.json', 'categories', 'names']) cpSync(join(DATA, path), join(OUT, 'data', path), { recursive: true });
if (existsSync(join(DATA, 'icons'))) cpSync(join(DATA, 'icons'), join(OUT, 'icons'), { recursive: true });
write('llms.txt', readFileSync('llms.txt', 'utf8').replaceAll(new RegExp(`${RAW_DATA_URL}/(?!lists/)`, 'g'), `${SITE}/data/`));
write('favicon.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><style>rect{fill:#2f5bea}@media(prefers-color-scheme:dark){rect{fill:#7b9bff}}</style><circle cx="5.5" cy="24.5" r="3" fill="#f5a524"/><rect x="11" y="17" width="5" height="10.5" rx="2.5"/><rect x="18.5" y="11" width="5" height="16.5" rx="2.5"/><rect x="26" y="4" width="5" height="23.5" rx="2.5"/></svg>');
const indexed = ['', 'browse/', ...categories.filter((c) => c.id !== 'other' && c.count >= 3).map((c) => `category/${c.id}/`), ...tools.filter(worthIndexing).map((t) => `tool/${t.repo}/`)];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexed.map((p) => `<url><loc>${SITE}/${p}</loc><lastmod>${isoDay(new Date(updated))}</lastmod></url>`).join('\n')}\n</urlset>\n`);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
write('_headers', Object.entries(HEADERS).map(([path, headers]) => `${path}\n${Object.entries(headers).map(([k, v]) => `  ${k}: ${v}`).join('\n')}\n`).join('\n'));
console.log(`Built ${tools.length} tool pages, ${indexed.length} of ${tools.length + categories.length + 2} pages offered to search engines`);
