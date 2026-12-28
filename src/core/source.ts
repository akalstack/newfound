import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { RAW_DATA_URL } from './config.ts';
import type { Dataset } from './types.ts';

export interface Loaded { data: Dataset | null; source: string; problem: string | null }

const TTL_MS = 15 * 60_000;
const cacheDir = () => join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'newfound');

const isDataset = (v: unknown): v is Dataset =>
  typeof v === 'object' && v !== null && (v as Dataset).schema === 1 && Array.isArray((v as Dataset).tools) && typeof (v as Dataset).generatedAt === 'string';

function parse(text: string): Dataset {
  const value: unknown = JSON.parse(text);
  if (!isDataset(value)) throw new Error('unexpected data format; update newfound');
  return value;
}

/**
 * Loads tools.json from NEWFOUND_DATA (a folder or base URL) or the published data branch.
 * Remote data is cached for 15 minutes, and an older copy is used when the network fails.
 */
export async function loadData(base = process.env.NEWFOUND_DATA || RAW_DATA_URL): Promise<Loaded> {
  if (!/^https?:\/\//.test(base)) {
    try {
      return { data: parse(await readFile(join(base, 'tools.json'), 'utf8')), source: base, problem: null };
    } catch (error) {
      return { data: null, source: base, problem: `Could not read data: ${(error as Error).message}` };
    }
  }
  const url = `${base.replace(/\/$/, '')}/tools.json`;
  const cached = join(cacheDir(), `${createHash('sha256').update(url).digest('hex').slice(0, 16)}.json`);
  const age = await stat(cached).then((s) => Date.now() - s.mtimeMs, () => Infinity);
  if (age < TTL_MS) {
    try {
      return { data: parse(await readFile(cached, 'utf8')), source: url, problem: null };
    } catch { /* fetch a fresh copy below */ }
  }
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { 'user-agent': 'newfound' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const data = parse(text);
    try {
      await mkdir(cacheDir(), { recursive: true });
      const temporary = `${cached}.${process.pid}.tmp`;
      await writeFile(temporary, text);
      await rename(temporary, cached);
    } catch { /* a read-only home is fine */ }
    return { data, source: url, problem: null };
  } catch (error) {
    const reason = `Could not download data (${(error as Error).message})`;
    try {
      return { data: parse(await readFile(cached, 'utf8')), source: url, problem: `${reason}; using an older saved copy` };
    } catch {
      return { data: null, source: url, problem: reason };
    }
  }
}
