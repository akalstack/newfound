import { expect, test } from 'vitest';
import { Live } from '../src/core/live.ts';
import { replacedProduct } from '../src/core/search.ts';
import { Service } from '../src/core/service.ts';
import { apiRepo, fakeGitHub, NOW, TOOLS } from './fixtures.ts';

type Answer = { status: string; results: { repo: string; why: string }[]; stated_alternatives: { repo: string }[]; [k: string]: any };
const make = (items: ReturnType<typeof apiRepo>[] = [], data: 'ok' | 'missing' = 'ok') =>
  new Service({
    now: () => NOW, live: new Live(fakeGitHub(items), ''),
    load: async () => (data === 'ok' ? { data: { schema: 1, generatedAt: '2026-12-28T11:30:00Z', tools: TOOLS }, source: 'test', problem: null } : { data: null, source: 'test', problem: 'offline' }),
  });
const search = async (query: string) => ((await make().search({ query })) as Answer).results.map((r) => r.repo);

test('search works by need', async () => {
  expect((await search('fast screen recorder'))[0]).toBe('anomalyco/isocast');
  expect((await search('PDF reader in Rust'))[0]).toBe('anomalyco/darkline');
  expect((await search('faster OBS alternative'))[0]).toBe('anomalyco/isocast');
  expect((await search('voice typing'))[0]).toBe('anomalyco/hex');
});
test('product names are read from the wording', () => {
  expect(['alternative to OBS Studio', 'faster OBS alternative', 'something faster than ripgrep', 'pdf reader'].map(replacedProduct)).toEqual(['OBS Studio', 'OBS', 'ripgrep', null]);
});
test('every answer carries dates and the third-party notice', async () => {
  const s = make();
  for (const a of [await s.lookup({ name: 'blood' }), await s.search({ query: 'pdf' }), await s.trending({}), await s.get({ repo: 'anomalyco/blood' }), await s.alternatives({ tool: 'OBS' })]) {
    expect(a).toMatchObject({ data_updated_at: '2026-12-28T11:30:00Z', data_age: '30 min' });
    expect(a.notice).toContain('third parties');
  }
});
test('filters combine, and unknown values explain themselves', async () => {
  const a = (await make().trending({ category: 'documents', ecosystem: 'Rust' })) as Answer;
  expect(a.results.map((r) => r.repo)).toEqual(['anomalyco/darkline']);
  await expect(make().trending({ ecosystem: 'cobol' })).rejects.toThrow(/Unknown ecosystem/);
});
test('stated alternatives come from the project text', async () => {
  const a = (await make().alternatives({ tool: 'OBS Studio' })) as Answer;
  expect(a.stated_alternatives.map((r) => r.repo)).toEqual(['anomalyco/isocast']);
});
test('details for a repository outside the data come live, with how to start', async () => {
  const a = (await make([apiRepo('new/fresh')]).get({ repo: 'https://github.com/new/fresh' })) as Answer;
  expect(a.source).toMatch(/live/);
  expect(a.tool.links).toMatchObject({ docs: 'https://github.com/new/fresh/blob/main/docs/start.md', llms_txt: 'https://github.com/new/fresh/blob/main/llms.txt' });
  expect(a.tool.project_text.install_command_ask_user_before_running).toBe('npm install -g fresh');
  expect(((await make().get({ repo: 'no/where' })) as Answer).status).toBe('not_found');
});
test('without data, lookup and search still work through GitHub', async () => {
  const s = make([apiRepo('new/recorder', { description: 'Screen recorder' })], 'missing');
  expect(await s.lookup({ name: 'recorder' })).toMatchObject({ status: 'found', data_problem: 'offline' });
  expect(((await s.search({ query: 'recorder' })) as Answer).results[0]!.repo).toBe('new/recorder');
});
