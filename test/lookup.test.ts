import { describe, expect, test } from 'vitest';
import { Live } from '../src/core/live.ts';
import { editDistance, lookup, splitOwner, splitQuery } from '../src/core/lookup.ts';
import { apiRepo, fakeGitHub, NOW, TOOLS } from './fixtures.ts';

const rival = apiRepo('jkindrix/blood', { stargazers_count: 177, forks_count: 12, description: 'Systems programming language with algebraic effects' });
const find = (q: string, items = [rival], hint?: string, tools = TOOLS) => lookup(q, { tools, now: NOW, live: new Live(fakeGitHub(items), ''), ...(hint ? { hint } : {}) });

test('separates the name from what kind of thing it is', () => {
  expect(splitQuery('blood language')).toMatchObject({ name: 'blood', hint: 'language', names: ['blood', 'bloodlanguage'] });
  expect(splitQuery('the hex app')).toMatchObject({ name: 'hex', hint: 'app' });
  expect(splitQuery('language')).toMatchObject({ name: 'language', hint: null });
  expect(splitOwner('that new language from the opencode team')).toEqual({ what: ['language'], owner: 'opencode' });
});

describe('lookup', () => {
  test('"blood language" finds anomalyco/blood first and shows the unrelated one', async () => {
    const r = await find('blood language');
    expect(r.status).toBe('found');
    expect(r.matches.slice(0, 2).map((m) => m.tool.repo)).toEqual(['anomalyco/blood', 'jkindrix/blood']);
  });
  test('names of similar weight are ambiguous', async () => {
    const r = await find('zap', [apiRepo('a/zap', { stargazers_count: 300, forks_count: 9 }), apiRepo('b/zap', { stargazers_count: 200, forks_count: 9 })]);
    expect(r.status).toBe('ambiguous');
  });
  test('a repository missing from the data is found live', async () => {
    const r = await find('sproing', [apiRepo('new/sproing', { stargazers_count: 12, created_at: '2026-12-28T09:00:00Z' })]);
    expect(r).toMatchObject({ status: 'found', live: true });
    expect(r.matches[0]).toMatchObject({ from: 'github', tool: { repo: 'new/sproing' } });
  });
  test('bought-looking stars never become a confident answer', async () => {
    const r = await find('photofix', [apiRepo('x/photofix', { stargazers_count: 600, forks_count: 0 })]);
    expect(r.status).toBe('possible');
  });
  test('never guesses', async () => expect(await find('qqzzxx', [])).toMatchObject({ status: 'not_found', matches: [] }));
  test('a hint that does not fit blocks a confident answer', async () => {
    expect((await find('darkline', [], 'database')).status).toBe('possible');
  });
  test('misspellings are offered, not asserted', async () => {
    const r = await find('blod language', [apiRepo('x/blod', { stargazers_count: 1 })]);
    expect(r.status).toBe('possible');
    expect(r.matches[0]!.tool.repo).toBe('anomalyco/blood');
    expect(editDistance('blood', 'boold')).toBe(2);
    expect(editDistance('blood', 'bolod')).toBe(1);
  });
  test('finds a tool by who made it', async () => {
    const r = await find('that new language from the opencode team', [apiRepo('anomalyco/opencode', { stargazers_count: 90000, forks_count: 900 })]);
    expect(r).toMatchObject({ status: 'possible', byOwner: true });
    expect(r.matches[0]!.tool.repo).toBe('anomalyco/blood');
    expect(r.matches[0]!.why).toContain('anomalyco/opencode');
  });
  test('a failed live search is reported, and local data still answers', async () => {
    const limited = (async () => new Response('{}', { status: 403, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Date.now() / 1000 + 30) } })) as unknown as typeof fetch;
    const r = await lookup('blood language', { tools: TOOLS, now: NOW, live: new Live(limited, '') });
    expect(r.matches[0]!.tool.repo).toBe('anomalyco/blood');
    expect(r.liveProblem).toMatch(/rate limit/);
  });
  test('quotes and qualifiers in a name stay plain words', async () => {
    const calls: string[] = [];
    await lookup('x" user:evil', { tools: [], now: NOW, live: new Live(fakeGitHub([], calls), '') });
    expect(calls.map(decodeURIComponent).join()).not.toMatch(/["]|user:/);
  });
  test('a token GitHub rejects is dropped and the request repeated without it', async () => {
    const seen: (string | null)[] = [];
    const picky = (async (_: string, init: RequestInit) => {
      const auth = new Headers(init.headers).get('authorization');
      seen.push(auth);
      return auth ? new Response('{}', { status: 401 }) : Response.json({ items: [] });
    }) as unknown as typeof fetch;
    await new Live(picky, 'bad').search('x');
    expect(seen).toEqual(['Bearer bad', null]);
  });
});
