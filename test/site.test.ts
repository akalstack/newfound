import { expect, test } from 'vitest';
import { analyze } from '../src/core/analyze.ts';
import { html } from '../src/site/html.ts';
import { layout, toolPage, worthIndexing, type Context } from '../src/site/pages.ts';
import { age, birthLine, renderRow, type Row } from '../src/site/row.ts';
import { NOW, tool } from './fixtures.ts';

const ctx: Context = { updated: NOW.toISOString(), labels: { other: 'Other' }, categories: [], total: 1, version: 'x' };
const row = (over: Partial<Row> = {}): Row => ({ r: 'a/b', d: 'd', c: ['other'], e: [], t: '', s: 10, b: Date.parse('2026-12-12T00:00:00Z') / 60_000, g: [1, 2, 3], x: [0, 0, 0], k: [1, 1, 1], h: Array(30).fill(1), i: null, l: [], f: 0, ...over });
const attack = '"><script>alert(1)</script><img src=x onerror=alert(1)>';

test('values are escaped, trusted markup is not', () => {
  expect(html`<a title="${attack}">${html`<b>ok</b>`}</a>`.value).toBe('<a title="&#34;&#62;&#60;script&#62;alert(1)&#60;/script&#62;&#60;img src=x onerror=alert(1)&#62;"><b>ok</b></a>');
});
test('hostile project text stays text in rows and pages', () => {
  expect(renderRow(row({ d: attack, l: [attack] }), 1, ctx.updated, ctx.labels, './').value).not.toMatch(/<script|<img/);
  const readme = `Some words that are long enough to become the introduction ${attack}`;
  const t = tool('a/b', { description: attack, readme, homepage: 'javascript:alert(1)', start: { readme: null, docs: 'javascript:alert(1)', install: attack, llmsTxt: null, skill: null }, ...analyze({ repo: 'a/b', description: attack, topics: [], language: null, readme }), intro: attack });
  const page = toolPage(t, row(), [], ctx);
  expect(page).not.toMatch(/<script>|<img|href="javascript/);
});
test('the birth line starts on the day the repository was created', () => {
  expect(birthLine(row(), ctx.updated).value).toContain('Created 16 days ago');
  const quietBefore = Array.from({ length: 30 }, (_, i) => (i < 13 ? 0 : 5));
  expect(birthLine(row({ h: quietBefore }), ctx.updated).value).toContain('cx="108"');
  // GitHub's star day can start before the UTC creation date.
  expect(birthLine(row(), ctx.updated).value).toContain('cx="100"');
  expect(birthLine(row({ b: 0 }), ctx.updated).value).not.toContain('circle');
});
test('estimates are labelled', () => expect(renderRow(row({ x: [0, 1, 0] }), 1, ctx.updated, ctx.labels, './').value).toContain('estimated, '));
test('ages read naturally', () => {
  const at = (h: number) => (NOW.getTime() - h * 3_600_000) / 60_000;
  expect([0.5, 1.2, 30, 72].map((h) => age(at(h), ctx.updated))).toEqual(['under an hour old', '1 hour old', '30 hours old', '3 days old']);
});
test('thin pages are kept out of search engines', () => {
  expect(worthIndexing(tool('a/b', { stars: 900 }))).toBe(false);
  expect(layout({ path: 'tool/a/b/', title: 't', description: 'd', index: false, body: html`` }, ctx)).toContain('noindex');
});
