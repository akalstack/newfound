import { analyze } from './analyze.ts';
import { cleanLine, isRepo, safeUrl } from './text.ts';
import { startInfo } from './analyze.ts';
import type { Analysis, StartInfo, Tool } from './types.ts';

/** What a single live GitHub answer can tell us. Dataset tools fit this shape too. */
export type Candidate = Pick<Tool, 'repo' | 'description' | 'homepage' | 'createdAt' | 'pushedAt' | 'stars' | 'forks' | 'licence' | 'language' | 'topics'> & Analysis & { archived: boolean; fork: boolean };

interface ApiRepo {
  full_name: string; description: string | null; homepage: string | null; created_at: string; pushed_at: string; stargazers_count: number;
  forks_count: number; license: { spdx_id: string | null } | null; language: string | null; topics?: string[]; archived: boolean; fork: boolean; default_branch: string;
}

export class LiveError extends Error {}
export type Fetch = typeof fetch;

/** Live GitHub access. Works without a token (10 searches a minute) and uses GITHUB_TOKEN when it is set. */
export class Live {
  constructor(private fetcher: Fetch = fetch, private token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '') {}

  private async call(path: string, accept = 'application/vnd.github+json'): Promise<Response> {
    let res: Response;
    const headers: Record<string, string> = { accept, 'user-agent': 'newfound', 'x-github-api-version': '2026-03-10' };
    if (this.token) headers.authorization = `Bearer ${this.token}`;
    try {
      res = await this.fetcher(`https://api.github.com${path}`, { headers, signal: AbortSignal.timeout(12_000) });
    } catch (error) {
      throw new LiveError(`GitHub could not be reached (${(error as Error).message})`);
    }
    if (res.status === 401 && this.token) {
      this.token = '';
      return this.call(path, accept);
    }
    if (res.status === 429 || (res.status === 403 && (res.headers.get('x-ratelimit-remaining') === '0' || res.headers.has('retry-after')))) {
      const wait = Number(res.headers.get('retry-after')) || Math.max(1, Math.ceil(Number(res.headers.get('x-ratelimit-reset')) - Date.now() / 1000));
      throw new LiveError(`GitHub's rate limit is used up; try again in ${wait} s${this.token ? '' : ', or set GITHUB_TOKEN for a higher limit'}`);
    }
    return res;
  }

  async search(q: string, sort?: 'stars', perPage = 50): Promise<Candidate[]> {
    const params = new URLSearchParams({ q, per_page: String(perPage), ...(sort ? { sort, order: 'desc' } : {}) });
    const res = await this.call(`/search/repositories?${params}`);
    if (res.status === 422) return [];
    if (!res.ok) throw new LiveError(`GitHub search answered ${res.status}`);
    return ((await res.json()) as { items: ApiRepo[] }).items.filter((i) => isRepo(i.full_name)).map((i) => toCandidate(i));
  }

  async repo(repo: string): Promise<{ tool: Candidate; start: StartInfo } | null> {
    const res = await this.call(`/repos/${repo}`);
    if (res.status === 404 || res.status === 451) return null;
    if (!res.ok) throw new LiveError(`GitHub answered ${res.status}`);
    const api = (await res.json()) as ApiRepo;
    const raw = await this.call(`/repos/${api.full_name}/readme`, 'application/vnd.github.raw+json').catch(() => null);
    const readme = raw?.ok ? await raw.text() : '';
    const listing = await this.call(`/repos/${api.full_name}/contents`).catch(() => null);
    const rootEntries = listing?.ok ? ((await listing.json()) as { name: string }[]).map((e) => e.name) : [];
    const tool = toCandidate(api, readme);
    return {
      tool,
      start: startInfo({ repo: api.full_name, branch: api.default_branch, readme, homepage: tool.homepage, rootEntries, readmePath: rootEntries.find((e) => /^readme(\.|$)/i.test(e)) ?? null }),
    };
  }
}

function toCandidate(r: ApiRepo, readme = ''): Candidate {
  const spdx = r.license?.spdx_id ?? null;
  const base = {
    repo: r.full_name, description: cleanLine(r.description, 300), homepage: safeUrl(r.homepage), createdAt: r.created_at, pushedAt: r.pushed_at,
    stars: r.stargazers_count, forks: r.forks_count, licence: spdx === 'NOASSERTION' ? 'custom' : spdx, language: r.language,
    topics: (r.topics ?? []).slice(0, 20), archived: r.archived, fork: r.fork,
  };
  const { intro: _intro, ...analysis } = analyze({ ...base, readme });
  return { ...base, ...analysis };
}
