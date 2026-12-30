import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { expect, test } from 'vitest';
import { analyze } from '../src/core/analyze.ts';
import { BirthLine } from '../src/site/components/birth-line.tsx';
import { Browse } from '../src/site/components/browse.tsx';
import { ToolRow } from '../src/site/components/tool-list.tsx';
import { HEADERS } from '../src/site/headers.ts';
import { createSearch, DEFAULTS, fromQuery, isDefault, toQuery } from '../src/site/lib/filters.ts';
import { age, type Row } from '../src/site/row.ts';
import { ToolPage } from '../src/site/views/tool.tsx';
import { NOW, tool } from './fixtures.ts';

const updated = NOW.toISOString();
const labels = { other: 'Other' };
const row = (over: Partial<Row> = {}): Row => ({ r: 'a/b', d: 'd', c: ['other'], e: [], t: '', s: 10, b: Date.parse('2026-12-12T00:00:00Z') / 60_000, g: [1, 2, 3], x: [0, 0, 0], k: [1, 1, 1], h: Array(30).fill(1), i: null, l: [], f: 0, ...over });
const attack = '"><script>alert(1)</script><img src=x onerror=alert(1)>';
const line = (over: Partial<Row> = {}) => renderToStaticMarkup(<BirthLine row={row(over)} updated={updated} />);
const inList = (over: Partial<Row> = {}) => renderToStaticMarkup(<ToolRow row={row(over)} window={1} updated={updated} labels={labels} />);

test('hostile project text stays text in rows and pages', () => {
  expect(inList({ d: attack, l: [attack] })).not.toMatch(/<script|<img/);
  const readme = `Some words that are long enough to become the introduction ${attack}`;
  const t = tool('a/b', { description: attack, readme, homepage: 'javascript:alert(1)', start: { readme: null, docs: 'javascript:alert(1)', install: attack, llmsTxt: null, skill: null }, ...analyze({ repo: 'a/b', description: attack, topics: [], language: null, readme }), intro: attack });
  const page = renderToStaticMarkup(<ToolPage tool={t} row={row()} similar={[]} updated={updated} labels={labels} />);
  expect(page).toContain('&lt;script&gt;');
  expect(page).not.toMatch(/<script|<img|href="javascript/);
});
test('the HTML needs nothing the content security policy blocks', () => {
  expect(HEADERS['/*']!['Content-Security-Policy']).not.toContain('unsafe');
  const page = renderToStaticMarkup(<ToolPage tool={tool('a/b')} row={row()} similar={[row()]} updated={updated} labels={labels} />);
  const browse = renderToString(<Browse total={1} categories={[['other', 'Other', 1]]} ecosystems={[['rust', 'Rust']]} />);
  expect(page + browse).not.toMatch(/ style=|<style|<script/);
});
test('the birth line starts on the day the repository was created', () => {
  expect(line()).toContain('Created 16 days ago');
  expect(line({ h: Array.from({ length: 30 }, (_, i) => (i < 13 ? 0 : 5)) })).toContain('cx="108"');
  // GitHub's star day can start before the UTC creation date.
  expect(line()).toContain('cx="100"');
  expect(line({ b: 0 })).not.toContain('circle');
});
test('estimates are labelled', () => {
  expect(inList({ x: [0, 1, 0] })).toContain('estimated');
  expect(inList()).not.toContain('estimated');
});
test('ages read naturally', () => {
  const at = (h: number) => (NOW.getTime() - h * 3_600_000) / 60_000;
  expect([0.5, 1.2, 30, 72].map((h) => age(at(h), updated))).toEqual(['under an hour old', '1 hour old', '30 hours old', '3 days old']);
});
test('filters survive a trip through the address, and unknown values are ignored', () => {
  const known = { categories: ['databases'], ecosystems: ['rust'] };
  const query = 'q=pdf+reader&category=databases&ecosystem=rust&window=day&sort=new&fast=1';
  expect(toQuery(fromQuery(query, known))).toBe(query);
  expect(isDefault(fromQuery('category=nope&ecosystem=x&window=year&sort=old', known))).toBe(true);
  expect(toQuery(DEFAULTS)).toBe('');
});
test('browse search filters and orders rows', () => {
  const rows = [row({ r: 'a/pdf', d: 'PDF reader', b: 1, k: [9, 1, 1], c: ['documents'] }), row({ r: 'b/db', d: 'Database', b: 2, k: [1, 9, 1], f: 1 })];
  const find = createSearch({ updated, labels, rows });
  const names = (over: Partial<typeof DEFAULTS>) => find({ ...DEFAULTS, ...over }).map((r) => r.r);
  expect(names({})).toEqual(['b/db', 'a/pdf']);
  expect(names({ window: 'day' })).toEqual(['a/pdf', 'b/db']);
  expect(names({ sort: 'new' })).toEqual(['b/db', 'a/pdf']);
  expect(names({ q: 'pdf reader' })).toEqual(['a/pdf']);
  expect(names({ fast: true })).toEqual(['b/db']);
  expect(names({ category: 'documents' })).toEqual(['a/pdf']);
});
