import { describe, expect, test } from 'vitest';
import { alternativesOf, analyze, claimsFastOf, installOf, maturityOf, startInfo } from '../src/core/analyze.ts';
import { excludeReason } from '../src/core/exclude.ts';
import { hideEmails } from '../src/core/text.ts';
import { TOOLS, tool } from './fixtures.ts';

const get = (repo: string) => TOOLS.find((t) => t.repo === repo)!;

describe('categories', () => {
  test('a new language is tagged although GitHub reports C', () => {
    expect(get('anomalyco/blood').categories[0]).toBe('languages');
    expect(get('anomalyco/blood').ecosystems).toContain('blood');
  });
  test('tools outside programming stacks land in sensible places', () => {
    expect(get('anomalyco/hex').categories[0]).toBe('voice-audio');
    expect(get('anomalyco/darkline').categories[0]).toBe('documents');
    expect(get('anomalyco/isocast').categories[0]).toBe('video-screen');
  });
  test('no match becomes Other instead of being dropped', () => expect(get('someone/mystery').categories).toEqual(['other']));
  test('a tool for a language is not a language', () => {
    expect(tool('x/y', { description: 'Tree-sitter grammar for the Blood programming language' }).categories).not.toContain('languages');
    expect(tool('x/z', { description: 'Board editor', readme: 'This is a port of the board engine from C++ to the Blood programming language.' }).categories).toEqual(['other']);
  });
  test('Laravel comes from topics and wording, not from the language field', () => {
    expect(tool('x/a', { language: 'PHP', topics: ['laravel'] }).ecosystems).toEqual(['php', 'laravel']);
    expect(tool('x/b', { description: 'Admin panels for Laravel' }).ecosystems).toEqual(['laravel']);
  });
});

test('maturity statements keep the project\'s own sentence', () => {
  const found = maturityOf('', '> **X is early pre-alpha.** Do not use this in production. The TLS is unaudited.');
  expect(found.map((f) => f.label)).toEqual(['not for production', 'pre-alpha', 'unaudited']);
  expect(found[1]!.quote).toBe('X is early pre-alpha.');
});

test('a warning about one part is not reported for the whole project', () => {
  const found = maturityOf('', 'It is new. The cryptography is unaudited. Do not use them in production.');
  expect(found.find((f) => f.label.includes('production'))).toEqual({ label: 'parts not for production', quote: 'The cryptography is unaudited. Do not use them in production.' });
});

test('speed claims ignore words that only look like speed', () => {
  expect(claimsFastOf('A stupidly fast language', '')).toBe('A stupidly fast language');
  expect(claimsFastOf('FastAPI starter for fast-growing teams', '')).toBeNull();
});

test('named products are found in several wordings', () => {
  expect(alternativesOf('Open-source alternative to Notion, Linear and Slack.', '', [])).toEqual(['notion', 'linear', 'slack']);
  expect(alternativesOf('A free OBS alternative for Mac', '', ['obs-studio-alternative'])).toEqual(['obs', 'obs studio']);
  expect(alternativesOf('An open source alternative', '', [])).toEqual([]);
});

test('install command comes from a code block only', () => {
  expect(installOf('Run npm install x\n```sh\n$ brew install foo\n```')).toBe('brew install foo');
  expect(installOf('no code')).toBeNull();
});

test('links stay inside http and the repository', () => {
  const base = { repo: 'a/b', branch: 'main', readmePath: 'README.md', homepage: null, rootEntries: ['README.md', 'skills', 'llms.txt'] };
  const s = startInfo({ ...base, readme: '[Docs](javascript:alert(1)) [Documentation](docs/README.md)' });
  expect(s.docs).toBe('https://github.com/a/b/blob/main/docs/README.md');
  expect(s.llmsTxt).toBe('https://github.com/a/b/blob/main/llms.txt');
  expect(s.skill).toBe('https://github.com/a/b/tree/main/skills');
  expect(startInfo({ ...base, readme: '[Docs](../../../../evil/repo)' }).docs).toBeNull();
});

test.each([
  ['mixed', '<'.repeat(80_000) + '[a]('.repeat(20_000) + '```'.repeat(999)],
  ...['<', '[', '![', '`', '```\n', '[a](', '<a ', '<!--', '*', ' ', '\n', 'curl '].map((s) => [JSON.stringify(s), s.repeat(200_000 / s.length)]),
])('a README built to be slow is handled quickly: %s', (_name, readme) => {
  const started = performance.now();
  analyze({ repo: 'a/b', description: '', topics: [], language: null, readme });
  startInfo({ repo: 'a/b', branch: 'main', readmePath: 'README.md', readme, homepage: null, rootEntries: [] });
  expect(performance.now() - started).toBeLessThan(2000);
});

describe('exclusions', () => {
  const base = { repo: 'a/tool', description: 'A tool', topics: [] as string[], fork: false, archived: false, stars: 100, forks: 5, language: 'Go' as string | null };
  test.each([
    [{ ...base, fork: true }, 'fork'], [{ ...base, archived: true }, 'archived'], [{ ...base, repo: 'a/awesome-x' }, 'list'],
    [{ ...base, description: 'A curated list of tools' }, 'list'], [{ ...base, repo: 'a/dotfiles' }, 'dotfiles'],
    [{ ...base, description: 'Free course on Rust' }, 'course or reference'], [{ ...base, description: 'Photoshop crack 2026 free download' }, 'spam'],
    [{ ...base, description: 'Audio repair suite for Windows', stars: 448, forks: 0 }, 'suspicious stars'], [{ ...base, stars: 60, forks: 0, language: null }, 'suspicious stars'],
    [{ ...base, description: 'Keyless script executor for Roblox' }, 'spam'],
  ])('%o', (input, reason) => expect(excludeReason(input)).toBe(reason));
  test('a small new project without forks yet stays', () => expect(excludeReason({ ...base, stars: 60, forks: 0 })).toBeNull());
  test('a tool that makes courses stays', () => expect(excludeReason({ ...base, description: 'Course builder platform' })).toBeNull());
});

test('contact addresses are not republished, but clone addresses and image names stay', () => {
  expect(hideEmails('Write to jane.doe+x@mail.example.com.')).toBe('Write to [email].');
  expect(hideEmails('git clone git@github.com:a/b, logo@2x.png, npx @scope/pkg@1.2.3')).toBe('git clone git@github.com:a/b, logo@2x.png, npx @scope/pkg@1.2.3');
});
