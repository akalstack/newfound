import { CATEGORIES, categoryLabel, ECOSYSTEMS, PROJECT, REPO_URL } from '../core/config.ts';
import { formatAge, repoUrl, safeUrl } from '../core/text.ts';
import { WINDOW_DAYS, type Growth, type Tool, type WindowId } from '../core/types.ts';
import { describe } from '../core/view.ts';
import { html, type Safe } from './html.ts';
import { birthLine, icon, n, renderRow, signed, type Row } from './row.ts';

export const SITE = PROJECT.siteUrl;
export interface Context { updated: string; labels: Record<string, string>; categories: { id: string; label: string; count: number }[]; total: number; version: string }

const date = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));
const time = (iso: string) => html`<time datetime="${iso}">${date(iso)}, ${iso.slice(11, 16)} UTC</time>`;
const MARK = html`<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><circle class="spark" cx="5.5" cy="24.5" r="3"/><rect x="11" y="17" width="5" height="10.5" rx="2.5"/><rect x="18.5" y="11" width="5" height="16.5" rx="2.5"/><rect x="26" y="4" width="5" height="23.5" rx="2.5"/></svg>`;

interface Page { path: string; title: string; description: string; index: boolean; body: Safe; scripts?: string[] }

export function layout(page: Page, ctx: Context): string {
  const depth = page.path.split('/').length - 1;
  // The 404 page is served at any address, so its links cannot be relative.
  const root = page.path === '404.html' ? '/' : depth ? '../'.repeat(depth) : './';
  const canonical = `${SITE}/${page.path}`;
  return html`<!doctype html>
<html lang="en" data-root="${root}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${page.title}</title>
<meta name="description" content="${page.description}">
${page.index ? html`<link rel="canonical" href="${canonical}">` : html`<meta name="robots" content="noindex">`}
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#f6f6fb" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0b1120" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${PROJECT.displayName}">
<meta property="og:title" content="${page.title}">
<meta property="og:description" content="${page.description}">
<meta property="og:url" content="${canonical}">
<link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
<link rel="preload" href="${root}assets/jakarta-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${root}assets/style.css?v=${ctx.version}">
${(page.scripts ?? []).map((s) => html`<script type="module" src="${root}assets/${s}.js?v=${ctx.version}"></script>`)}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><nav class="wrap" aria-label="Main"><a class="brand" href="${root}">${MARK}${PROJECT.displayName}</a><div><a href="${root}browse/">Browse</a><a href="${root}#setup">Set up</a><a href="${REPO_URL}">GitHub</a></div></nav></header>
<main id="main" class="wrap">
${page.body}
</main>
<footer class="wrap"><p>Data from ${time(ctx.updated)}. Descriptions are each project's own words. Logos belong to their owners; <a href="${REPO_URL}/issues/new">ask for a correction or removal</a>.</p><p><a href="${REPO_URL}/blob/main/docs/ranking.md">How ranking works</a> <a href="${root}llms.txt">llms.txt</a> <a href="${REPO_URL}/blob/main/docs/data.md">Data files</a> <a href="https://akalstack.com">Made by Akalstack</a></p></footer>
</body>
</html>
`.value;
}

const axis = html`<div class="axis-key" aria-hidden="true"><span>30 days ago</span><span class="key"><svg viewBox="0 0 8 8"><circle class="spark" cx="4" cy="4" r="3"/></svg>created</span><span>today</span></div>`;
export const rowList = (rows: Row[], ctx: Context, root: string, id?: string) =>
  html`${axis}<ol class="rows"${id ? html` id="${id}"` : null}>${rows.map((r) => renderRow(r, 1, ctx.updated, ctx.labels, root))}</ol>`;

const NPX = 'npx -y @akalstack/newfound';
const SETUPS: { id: string; label: string; steps: { title: string; code: string }[] }[] = [
  { id: 'claude', label: 'Claude Code', steps: [
    { title: 'Skill', code: 'npx skills add akalstack/newfound -a claude-code' },
    { title: 'Or MCP server', code: `claude mcp add --scope user newfound -- ${NPX}` } ] },
  { id: 'cursor', label: 'Cursor', steps: [
    { title: 'Skill', code: 'npx skills add akalstack/newfound -a cursor' },
    { title: 'Or MCP server, in ~/.cursor/mcp.json', code: JSON.stringify({ mcpServers: { newfound: { command: 'npx', args: ['-y', '@akalstack/newfound'] } } }, null, 2) } ] },
  { id: 'codex', label: 'Codex', steps: [
    { title: 'Skill', code: 'npx skills add akalstack/newfound -a codex' },
    { title: 'Or MCP server', code: `codex mcp add newfound -- ${NPX}` } ] },
  { id: 'other', label: 'Other', steps: [
    { title: 'MCP server over stdio', code: NPX },
    { title: 'Or let the agent read the files', code: `${SITE}/llms.txt` } ] },
];

const setup = html`<section class="setup" id="setup" aria-labelledby="setup-title" data-tabs>
<h2 id="setup-title">Give it to your agent</h2>
<div role="tablist" aria-label="Agent" hidden>${SETUPS.map((s) => html`<button type="button" role="tab" id="tab-${s.id}" aria-controls="panel-${s.id}">${s.label}</button>`)}</div>
${SETUPS.map((s) => html`<div role="tabpanel" id="panel-${s.id}" aria-labelledby="tab-${s.id}"><h3 class="panel-name">${s.label}</h3>${s.steps.map((step, i) => html`<div class="step"><h4>${step.title}</h4><div class="code"><pre tabindex="0"><code id="code-${s.id}-${i}">${step.code}</code></pre><button type="button" data-copy="code-${s.id}-${i}" hidden>Copy</button></div></div>`)}</div>`)}
<p class="fine">Needs Node 20 or later. No account or key.</p>
</section>`;

export function home(rows: Row[], hero: { row: Row; tool: Tool } | null, ctx: Context): string {
  const body = html`<div class="hero"><div>
<h1>Find new tools while they're still new.</h1>
<p class="lead">Newfound is a skill and MCP server that lets AI agents look up open source tools released after their training data ends.</p>
${hero ? html`<figure class="story">${birthLine(hero.row, ctx.updated, 72)}<figcaption>Someone asked an AI agent about "blood language". It asked what they meant. <a href="tool/${hero.tool.repo}/">Blood</a> was 16 days old and had about 17,800 stars.</figcaption></figure>` : null}
</div>${setup}</div>
<section aria-labelledby="rising"><div class="section-head"><h2 id="rising">Rising this week</h2><a href="browse/">Search and filter all ${n(ctx.total)}</a></div>${rowList(rows, ctx, './')}<p><a class="button" href="browse/">Browse all tools</a></p></section>
<section aria-labelledby="categories"><h2 id="categories">By what they're for</h2><ul class="directory">${ctx.categories.map((c) => html`<li><a href="category/${c.id}/">${c.label}</a> <span>${n(c.count)}</span></li>`)}</ul></section>`;
  return layout({ path: '', title: 'Newfound: new and trending GitHub tools for AI agents', description: 'A skill and MCP server that lets Claude Code, Cursor, Codex and other AI agents look up new open source tools. See what is rising on GitHub now.', index: true, body, scripts: ['setup'] }, ctx);
}

export function browse(rows: Row[], ctx: Context): string {
  const option = (value: string, label: string) => html`<option value="${value}">${label}</option>`;
  const ECO: Record<string, string> = { php: 'PHP', cpp: 'C++', csharp: 'C#', typescript: 'TypeScript', javascript: 'JavaScript', 'react-native': 'React Native' };
  const body = html`<h1>Browse new tools</h1>
<form id="filters" class="filters" role="search" hidden>
<label class="search">What do you need?<input type="search" name="q" placeholder="PDF reader in Rust" autocomplete="off" enterkeyhint="search"></label>
<label>What it's for<select name="category">${option('', 'Anything')}${ctx.categories.map((c) => option(c.id, `${c.label} (${n(c.count)})`))}</select></label>
<label>Language or framework<select name="ecosystem">${option('', 'Any')}${ECOSYSTEMS.map(([id]) => option(id, ECO[id] ?? id[0]!.toUpperCase() + id.slice(1)))}</select></label>
<fieldset><legend>Growth over</legend><div class="segments">${([['day', '24 hours'], ['week', '7 days'], ['month', '30 days']] as const).map(([v, l]) => html`<label><input type="radio" name="window" value="${v}"${v === 'week' ? html` checked` : null}><span>${l}</span></label>`)}</div></fieldset>
<label>Order<select name="sort">${option('rising', 'Rising fastest')}${option('new', 'Newest first')}</select></label>
<label class="check"><input type="checkbox" name="fast" value="1">Says it's fast</label>
<button type="reset">Clear</button>
</form>
<p id="count" role="status">The current top 40.</p>
${rowList(rows, ctx, '../', 'results')}
<p><button type="button" id="more" class="button" hidden>Show more</button></p>
<noscript><p>Filters need JavaScript. You can still open a category:</p><ul class="directory">${ctx.categories.map((c) => html`<li><a href="../category/${c.id}/">${c.label}</a></li>`)}</ul></noscript>`;
  return layout({ path: 'browse/', title: 'Browse new GitHub tools | Newfound', description: `Search ${n(ctx.total)} open source tools created in the last year by need, category, language and growth.`, index: true, body, scripts: ['browse'] }, ctx);
}

export function category(id: string, rows: Row[], total: number, ctx: Context): string {
  const label = categoryLabel(id);
  const body = html`<nav class="crumbs" aria-label="Breadcrumb"><a href="../../">Newfound</a> / <a href="../../browse/">Browse</a></nav><h1>${label}</h1><p class="lead">${total > rows.length ? `The top ${rows.length} of ${n(total)}` : `All ${n(total)}`} new tools, by growth over 7 days and project health. <a href="../../browse/?category=${id}">Search and filter these</a></p>${rowList(rows, ctx, '../../')}`;
  return layout({ path: `category/${id}/`, title: `New GitHub tools: ${label} | Newfound`, description: `New and trending open source tools for ${label.toLowerCase()}, with stars, growth, age and known limits.`, index: id !== 'other' && total >= 3, body }, ctx);
}

const BASIS: Record<Growth['basis'], string> = {
  'since-creation': 'all its stars, since it is younger than this', snapshots: 'measured from our dated counts', 'star-history': "measured from GitHub's star history", average: 'an estimate: total stars divided by age',
};

/** Only pages with enough of their own content are offered to search engines. */
export const worthIndexing = (t: Tool) => t.stars >= 500 && t.description.length >= 30 && t.intro.length >= 120 && t.start !== null;

export function toolPage(tool: Tool, row: Row, similar: Row[], ctx: Context): string {
  const root = '../../../';
  const name = tool.repo.split('/')[1]!;
  const owner = tool.repo.split('/')[0]!;
  const score = tool.score.week;
  const link = (url: string | null | undefined, text: string) => (safeUrl(url) ? html`<li><a href="${safeUrl(url)}" rel="nofollow noopener">${text}</a></li>` : null);
  const facts: [string, Safe | string | null][] = [
    ['Stars', n(tool.stars)], ['Created', time(tool.createdAt)], ['First seen by Newfound', time(tool.firstSeenAt)], ['Last updated here', time(tool.updatedAt)], ['Last push', time(tool.pushedAt)],
    ['Licence', tool.licence === 'custom' ? 'Not a standard one; read it first' : (tool.licence ?? 'None detected')], ['Main language, per GitHub', tool.language],
    ['Latest release', tool.latestRelease ? html`${tool.latestRelease.tag}, ${date(tool.latestRelease.at)}` : tool.releases === 0 ? 'None' : null],
    ['Forks', n(tool.forks)], ['Open issues', n(tool.openIssues)], ['Commits, last 30 days', tool.commits30d === null ? null : n(tool.commits30d)], ['Commit authors, last 30 days', tool.authors30d === null ? null : n(tool.authors30d)],
  ];
  const parts: [string, number, number][] = [['Growth', score.growth, 60], ['Share of stars gained this week', score.share, 15], ['Project health', score.health, 25]];
  const body = html`<nav class="crumbs" aria-label="Breadcrumb"><a href="${root}">Newfound</a> / <a href="${root}category/${tool.categories[0]}/">${categoryLabel(tool.categories[0]!)}</a></nav>
<div class="tool-head">${icon(row, root, 'large')}<div><h1>${name}</h1><p class="owner">by ${owner}</p></div><a class="button" href="${repoUrl(tool.repo)}" rel="noopener">View on GitHub</a></div>
<p class="lead">${describe(tool) || 'This project has no description.'}</p>
${tool.maturity.length || tool.notes.length ? html`<section class="limits" aria-labelledby="limits"><h2 id="limits">Before you use it</h2>${tool.maturity.length ? html`<p>Its README says:</p><ul>${[...new Set(tool.maturity.map((m) => m.quote))].map((q) => html`<li><q>${q}</q></li>`)}</ul>` : null}${tool.notes.length ? html`<p>From the numbers:</p><ul>${tool.notes.map((c) => html`<li>${c[0]!.toUpperCase() + c.slice(1)}</li>`)}</ul>` : null}</section>` : null}
<section aria-labelledby="growth"><h2 id="growth">Growth</h2><div class="big-line">${axis}${birthLine(row, ctx.updated, 72)}</div>
<ul class="growth">${(Object.keys(WINDOW_DAYS) as WindowId[]).map((w) => html`<li><strong>${signed(tool.growth[w].stars)}</strong> in ${w === 'day' ? '1 day' : `${WINDOW_DAYS[w]} days`}<span>${BASIS[tool.growth[w].basis]}</span></li>`)}</ul></section>
<div class="columns"><section aria-labelledby="facts"><h2 id="facts">Facts</h2><dl>${facts.map(([k, v]) => (v ? html`<div><dt>${k}</dt><dd>${v}</dd></div>` : null))}</dl></section>
<div><section aria-labelledby="rank"><h2 id="rank">Why it ranks here</h2><p>It scores ${score.total} of 100 for the last 7 days. This sorts lists; it does not rate quality. <a href="${REPO_URL}/blob/main/docs/ranking.md">The formula</a></p><ul class="score">${parts.map(([label, value, max]) => html`<li><span>${label}</span><span>${value} of ${max}</span><meter min="0" max="${max}" value="${value}">${value} of ${max}</meter></li>`)}</ul>${score.adjustments.map((a) => html`<p>Adjusted ${a}</p>`)}</section>
<section aria-labelledby="start"><h2 id="start">Start</h2>${tool.start?.install ? html`<p>Its README gives this command. Read it before you run it.</p><div class="code"><pre tabindex="0"><code id="install">${tool.start.install}</code></pre><button type="button" data-copy="install" hidden>Copy</button></div>` : null}<ul class="links">${link(repoUrl(tool.repo), 'Repository')}${link(tool.homepage, 'Homepage')}${link(tool.start?.docs, 'Docs')}${link(tool.start?.llmsTxt, 'llms.txt')}${link(tool.start?.skill, 'Its own agent skill')}</ul>${tool.claimsFast ? html`<p class="fine">The project says it is fast. Newfound has not measured that.</p>` : null}</section></div></div>
${tool.intro ? html`<section aria-labelledby="readme"><h2 id="readme">From its README</h2><blockquote>${tool.intro}</blockquote></section>` : null}
${similar.length ? html`<section aria-labelledby="similar"><h2 id="similar">Also rising in ${categoryLabel(tool.categories[0]!)}</h2>${rowList(similar, ctx, root)}</section>` : null}`;
  const text = describe(tool);
  return layout({ path: `tool/${tool.repo}/`, title: `${name} by ${owner}: stars, growth and limits | Newfound`, description: (text ? `${text} ` : '') + `${n(tool.stars)} stars, ${formatAge(tool.createdAt, new Date(ctx.updated))} old.`, index: worthIndexing(tool), body, scripts: ['setup'] }, ctx);
}

export const notFound = (ctx: Context) =>
  layout({ path: '404.html', title: 'Page not found | Newfound', description: 'This page does not exist.', index: false, body: html`<h1>This page isn't here</h1><p class="lead">Newfound keeps tools for a year and drops ones that stop growing, so a tool page can go away.</p><p><a class="button" href="/browse/">Search all tools</a></p>` }, ctx);

export const categoryIds = [...CATEGORIES.map((c) => c.id), 'other'];
