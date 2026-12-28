import { execFileSync } from 'node:child_process';

const API = 'https://api.github.com';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class BudgetError extends Error {}

/** Reads a token at run time only. It is never logged or written. */
export function readToken(): string {
  const fromEnv = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (fromEnv) return fromEnv;
  try {
    return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    throw new Error('Set GITHUB_TOKEN, or sign in with `gh auth login`. The collector needs an authenticated API.');
  }
}

export class GitHub {
  requests = 0;
  coreRemaining = Infinity;
  private nextSearch = 0;

  constructor(private token: string, private maxWaitMs = 120_000) {}

  private async request(path: string, init: RequestInit = {}, attempt = 0): Promise<Response> {
    this.requests++;
    let res: Response;
    try {
      res = await fetch(API + path, {
        ...init,
        signal: AbortSignal.timeout(60_000),
        headers: {
          accept: 'application/vnd.github+json',
          authorization: `Bearer ${this.token}`,
          'user-agent': 'newfound-collector',
          'x-github-api-version': '2026-03-10',
        },
      });
    } catch (error) {
      if (attempt >= 3) throw error;
      await sleep(2 ** attempt * 1000);
      return this.request(path, init, attempt + 1);
    }
    if (res.headers.get('x-ratelimit-resource') === 'core') this.coreRemaining = Number(res.headers.get('x-ratelimit-remaining'));
    if (res.status === 403 || res.status === 429) {
      const retryAfter = Number(res.headers.get('retry-after'));
      const exhausted = res.headers.get('x-ratelimit-remaining') === '0';
      if (res.status === 403 && !retryAfter && !exhausted && !/rate limit/i.test(await res.clone().text())) return res;
      const wait = retryAfter ? retryAfter * 1000 : exhausted ? Number(res.headers.get('x-ratelimit-reset')) * 1000 - Date.now() + 1000 : 60_000;
      if (attempt >= 3 || wait > this.maxWaitMs) throw new BudgetError(`GitHub rate limit reached; next window in ${Math.ceil(wait / 1000)} s`);
      await sleep(Math.max(1000, wait));
      return this.request(path, init, attempt + 1);
    }
    if (res.status >= 500 && attempt < 3) {
      await sleep(2 ** attempt * 1500);
      return this.request(path, init, attempt + 1);
    }
    return res;
  }

  async get<T>(path: string): Promise<{ status: number; data: T | null }> {
    const res = await this.request(path);
    return { status: res.status, data: res.ok ? ((await res.json()) as T) : null };
  }

  /** Search allows 30 requests a minute, so calls are spaced. */
  async search(q: string, page = 1): Promise<SearchPage> {
    const wait = this.nextSearch - Date.now();
    this.nextSearch = Math.max(Date.now(), this.nextSearch) + 2100;
    if (wait > 0) await sleep(wait);
    const { status, data } = await this.get<SearchPage>(
      `/search/repositories?${new URLSearchParams({ q, sort: 'stars', order: 'desc', per_page: '100', page: String(page) })}`,
    );
    if (!data) throw new Error(`GitHub search failed with ${status} for: ${q}`);
    return data;
  }

  async graphql<T>(query: string, variables: Record<string, unknown>): Promise<{ data: T | null; errors?: { type?: string; message: string }[] }> {
    const res = await this.request('/graphql', { method: 'POST', body: JSON.stringify({ query, variables }) });
    if (!res.ok) throw new Error(`GitHub GraphQL failed with ${res.status}`);
    return (await res.json()) as { data: T | null };
  }
}

export interface SearchPage { total_count: number; incomplete_results: boolean; items: SearchItem[] }
export interface SearchItem {
  id: number; node_id: string; full_name: string; description: string | null; homepage: string | null; fork: boolean; archived: boolean;
  is_template?: boolean; created_at: string; pushed_at: string; stargazers_count: number; forks_count: number;
  open_issues_count: number; language: string | null; topics?: string[]; license: { spdx_id: string | null } | null; owner: { id: number } | null;
}

export async function mapLimit<T>(items: T[], limit: number, run: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items];
  await Promise.all(Array.from({ length: limit }, async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) await run(item);
  }));
}
