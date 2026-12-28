import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { CATEGORIES, categoryLabel, RAW_DATA_URL, REPO_URL } from '../core/config.ts';
import { squash } from '../core/lookup.ts';
import { trending } from '../core/search.ts';
import { cleanLine, nameOf } from '../core/text.ts';
import type { Tool } from '../core/types.ts';
import { brief, describe, NOTICE } from '../core/view.ts';
import { inCategory, newestTools } from './lists.ts';
import { writeJson } from './store.ts';

/** File that holds a name: its first letter, "0" for any digit, "_" for the rest. */
export function nameShard(name: string): string {
  const first = squash(name)[0] ?? '_';
  return /[a-z]/.test(first) ? first : /[0-9]/.test(first) ? '0' : '_';
}

/** Small JSON files at stable paths, for agents that have neither the skill nor the MCP server. */
export function writePublicFiles(dir: string, tools: Tool[], now: Date) {
  const head = { schema: 1, data_updated_at: now.toISOString(), notice: NOTICE };
  for (const folder of ['categories', 'names']) {
    rmSync(join(dir, folder), { recursive: true, force: true });
    mkdirSync(join(dir, folder), { recursive: true });
  }
  const top = (list: Tool[], count: number) => list.slice(0, count).map((t) => brief(t, now));
  const week = trending(tools, 'week', {}, now);
  writeJson(dir, 'trending.json', { ...head, results: top(week, 50) });
  writeJson(dir, 'new.json', { ...head, results: top(newestTools(tools, now), 50) });

  const categories = [...CATEGORIES.map((c) => c.id), 'other'].flatMap((id) => {
    const members = inCategory(week, id);
    if (!members.length) return [];
    writeJson(join(dir, 'categories'), `${id}.json`, { ...head, category: id, label: categoryLabel(id), total: members.length, results: top(members, 50) });
    return [{ id, label: categoryLabel(id), tools: members.length, url: `${RAW_DATA_URL}/categories/${id}.json` }];
  });

  const shards = new Map<string, Record<string, unknown[]>>();
  for (const t of [...tools].sort((a, b) => b.stars - a.stars)) {
    const name = nameOf(t.repo).toLowerCase();
    const shard = shards.get(nameShard(name)) ?? Object.create(null) as Record<string, unknown[]>;
    (shard[name] ??= []).push({ repo: t.repo, stars: t.stars, created: t.createdAt.slice(0, 10), categories: t.categories, description: cleanLine(describe(t), 100) });
    shards.set(nameShard(name), shard);
  }
  for (const [shard, names] of shards) writeJson(join(dir, 'names'), `${shard}.json`, { ...head, names });

  writeJson(dir, 'index.json', {
    ...head, tools: tools.length, docs: `${REPO_URL}/blob/main/llms.txt`,
    files: {
      trending: `${RAW_DATA_URL}/trending.json`, new_in_48_hours: `${RAW_DATA_URL}/new.json`,
      names: `${RAW_DATA_URL}/names/{first letter, 0 for digits, _ for other}.json`, everything: `${RAW_DATA_URL}/tools.json`,
    },
    categories,
  });
}
