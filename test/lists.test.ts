import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { README_END, README_START, renderLists, table, updateReadme } from '../src/collector/lists.ts';
import { nameShard, writePublicFiles } from '../src/collector/publish.ts';
import { escapeMarkdown, isRepo, parseRepo, safeUrl } from '../src/core/text.ts';
import { NOW, tool, TOOLS } from './fixtures.ts';

const nasty = tool('evil/repo', { description: '| x | [click](https://evil.test) <img src=x onerror=alert(1)> `a` @octocat www.evil.test\n# Heading \u202Eabc --> <!-- rising:end -->' });

test('project text cannot leave its table cell', () => {
  const text = escapeMarkdown(nasty.description);
  expect(text).not.toMatch(/(?<![\\&])[|[\]`#*_]|<|>|https:\/\/|www\.|@o|\n|\u202E/);
  expect(table([nasty], 'week', NOW).split('\n')).toHaveLength(3);
});
test('repository names and URLs are checked', () => {
  expect(['a/b', 'a/b.js', 'a/..', '../b', 'a/b c', 'a/b)'].map(isRepo)).toEqual([true, true, false, false, false, false]);
  expect(parseRepo('https://github.com/anomalyco/blood.git')).toBe('anomalyco/blood');
  expect(parseRepo('blood')).toBeNull();
  expect([safeUrl('javascript:alert(1)'), safeUrl('https://u:p@x.test'), safeUrl('https://x.test/a')]).toEqual([null, null, 'https://x.test/a']);
});
test('estimates are labelled in lists', () => {
  expect(table([tool('a/old', { createdAt: '2026-10-01T00:00:00Z' })], 'week', NOW)).toContain('(estimate)');
});
test('lists cover every category, and Other', () => {
  const files = renderLists(TOOLS, NOW);
  expect(files.get('new-languages.md')).toContain('anomalyco/blood');
  expect(files.get('new-other.md')).toContain('someone/mystery');
  expect(files.get('README.md')).toContain('(new-languages.md)');
});
test('the README block is replaced in place, even with hostile text', () => {
  const once = updateReadme(`top\n${README_START}\nold\n${README_END}\nbottom\n`, [...TOOLS, nasty], NOW.toISOString());
  expect(updateReadme(once, [...TOOLS, nasty], NOW.toISOString())).toBe(once);
  expect(once.startsWith('top\n') && once.endsWith(`${README_END}\nbottom\n`)).toBe(true);
});
test('names are grouped by first letter', () => {
  expect(['Blood', '3d', '_x', '日本'].map(nameShard)).toEqual(['b', '0', 'x', '_']);
  const dir = mkdtempSync(join(tmpdir(), 'newfound-'));
  writePublicFiles(dir, [...TOOLS, tool('x/constructor')], NOW);
  expect(JSON.parse(readFileSync(join(dir, 'names/b.json'), 'utf8')).names.blood[0].repo).toBe('anomalyco/blood');
  expect(JSON.parse(readFileSync(join(dir, 'names/c.json'), 'utf8')).names.constructor[0].repo).toBe('x/constructor');
});
