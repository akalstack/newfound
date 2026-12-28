import { analyze } from '../src/core/analyze.ts';
import { computeGrowth, computeScore, WINDOWS } from '../src/core/rank.ts';
import type { Tool, Growth, Score, WindowId } from '../src/core/types.ts';

export const NOW = new Date('2026-12-28T12:00:00Z');
let id = 1;
export function tool(repo: string, over: Partial<Tool> & { readme?: string } = {}): Tool {
  const { readme = '', ...rest } = over;
  const base = {
    id: id++, nodeId: 'n', repo, description: '', homepage: null, createdAt: '2026-12-12T00:00:00Z', firstSeenAt: '2026-12-13T00:00:00Z',
    updatedAt: NOW.toISOString(), enrichedAt: NOW.toISOString(), pushedAt: '2026-12-28T00:00:00Z', stars: 1000, forks: 60, openIssues: 3,
    licence: 'MIT', language: null, topics: [] as string[], watched: false, releases: 1, latestRelease: null, commits30d: 30, authors30d: 4, start: null, icon: null, history: null, notes: [], ...rest,
  };
  const t = { ...base, ...analyze({ ...base, readme }), ...rest, growth: {} as Record<WindowId, Growth>, score: {} as Record<WindowId, Score> } as Tool;
  for (const w of WINDOWS) {
    t.growth[w] = computeGrowth(t, w, []);
    t.score[w] = computeScore(t, w, t.growth[w]);
  }
  return t;
}

export const TOOLS = [
  tool('anomalyco/blood', { stars: 17851, forks: 733, language: 'C', description: 'A stupidly fast language for building anything.', topics: ['blood', 'cli', 'compiler', 'programming-language', 'refinement-types'], readme: '> [!WARNING]\n> **Blood is early pre-alpha and will change a lot.** Do not use them in production.\n\nBlood is a general-purpose programming language.' }),
  tool('anomalyco/hex', { stars: 12222, language: 'Rust', description: 'Local voice dictation for mac, windows and linux', topics: ['dictation', 'speech-to-text', 'rust'] }),
  tool('anomalyco/darkline', { stars: 2003, language: 'Rust', description: 'Darkline: a free, native PDF reader and editor' }),
  tool('anomalyco/isocast', { stars: 386, language: 'Rust', description: "Free, open-source OBS alternative for Mac: scenes and sources, about half OBS's CPU. Rust, Apple silicon.", topics: ['obs-alternative', 'screen-recorder'] }),
  tool('acme/pdfkitty', { stars: 5000, language: 'Python', description: 'PDF reader for the web' }),
  tool('someone/mystery', { stars: 900, description: 'Something wonderful' }),
];

export const apiRepo = (full_name: string, over: Record<string, unknown> = {}) => ({
  full_name, description: '', homepage: null, created_at: '2026-01-09T00:00:00Z', pushed_at: '2026-12-01T00:00:00Z', stargazers_count: 10, forks_count: 1,
  license: null, language: null, topics: [], archived: false, fork: false, default_branch: 'main', ...over,
});

/** A fake GitHub: answers searches with the items whose name contains the first word. */
export function fakeGitHub(items: ReturnType<typeof apiRepo>[], calls: string[] = []): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = new URL(String(input));
    calls.push(url.pathname + url.search);
    if (url.pathname === '/search/repositories') {
      const q = url.searchParams.get('q')!;
      const owner = q.match(/user:(\S+)/)?.[1];
      const word = q.split(' ')[0]!.toLowerCase();
      return Response.json({ items: items.filter((i) => (owner ? i.full_name.startsWith(`${owner}/`) : i.full_name.toLowerCase().split('/')[1]!.includes(word))) });
    }
    const hit = items.find((i) => url.pathname.toLowerCase() === `/repos/${i.full_name.toLowerCase()}`);
    if (hit) return Response.json(hit);
    if (url.pathname.endsWith('/readme')) return new Response('```sh\nnpm install -g fresh\n```\n[Docs](docs/start.md)');
    if (url.pathname.endsWith('/contents')) return Response.json([{ name: 'README.md' }, { name: 'llms.txt' }]);
    return new Response('{}', { status: 404 });
  }) as typeof fetch;
}
