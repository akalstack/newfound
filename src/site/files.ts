import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW_DATA_URL } from '../core/config.ts';
import { isoDay } from '../core/text.ts';
import { categories, categoryIndexed, DATA, labels, rowOf, SITE, tools, updated, worthIndexing } from './data.ts';
import { HEADERS } from './headers.ts';
import type { BrowseData } from './row.ts';

/** Runs after `astro build` and adds the files that are not pages. */
const OUT = 'site-dist';
const write = (path: string, text: string) => writeFileSync(join(OUT, path), text);

write('browse.json', JSON.stringify({ updated, labels, rows: tools.map(rowOf) } satisfies BrowseData));
for (const path of ['index.json', 'trending.json', 'new.json', 'tools.json', 'categories', 'names']) cpSync(join(DATA, path), join(OUT, 'data', path), { recursive: true });
if (existsSync(join(DATA, 'icons'))) cpSync(join(DATA, 'icons'), join(OUT, 'icons'), { recursive: true });
write('llms.txt', readFileSync('llms.txt', 'utf8').replaceAll(new RegExp(`${RAW_DATA_URL}/(?!lists/)`, 'g'), `${SITE}/data/`));
write('favicon.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#f5f5f6" d="M0 0h32v32H0z"/><path fill="#dcdce0" d="M0 0h4v32H0z"/><path fill="#c9c6d3" d="M4 0h5v32H4z"/><path fill="#a797cf" d="M9 0h8v32H9z"/><path fill="#5b3fa3" d="M17 0h15v32H17z"/></svg>');

const indexed = ['', 'browse/', ...categories.filter(categoryIndexed).map((c) => `category/${c.id}/`), ...tools.filter(worthIndexing).map((t) => `tool/${t.repo}/`)];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexed.map((p) => `<url><loc>${SITE}/${p}</loc><lastmod>${isoDay(new Date(updated))}</lastmod></url>`).join('\n')}\n</urlset>\n`);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
write('_headers', Object.entries(HEADERS).map(([path, headers]) => `${path}\n${Object.entries(headers).map(([k, v]) => `  ${k}: ${v}`).join('\n')}\n`).join('\n'));
console.log(`Built ${tools.length} tool pages, ${indexed.length} of ${tools.length + categories.length + 2} pages offered to search engines`);
