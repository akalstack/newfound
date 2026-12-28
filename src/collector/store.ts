import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { StarSnapshot } from '../core/rank.ts';
import { DAY_MS } from '../core/text.ts';
import type { Dataset, Tool } from '../core/types.ts';

interface SnapshotFile { at: string; stars: Record<string, number> }

function writeAtomic(path: string, text: string) {
  writeFileSync(`${path}.tmp`, text);
  renameSync(`${path}.tmp`, path);
}

export function readDataset(dir: string): Dataset | null {
  const path = join(dir, 'tools.json');
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Dataset) : null;
}

/** One tool per line keeps diffs readable. */
export function writeDataset(dir: string, generatedAt: string, tools: Tool[]) {
  mkdirSync(dir, { recursive: true });
  writeAtomic(join(dir, 'tools.json'), `{"schema":1,"generatedAt":${JSON.stringify(generatedAt)},"tools":[\n${tools.map((t) => JSON.stringify(t)).join(',\n')}\n]}\n`);
}

export function writeJson(dir: string, name: string, value: unknown) {
  mkdirSync(dir, { recursive: true });
  writeAtomic(join(dir, name), `${JSON.stringify(value, null, 1)}\n`);
}

/** Snapshots are taken once per six-hour slot: 2026-12-28T06.json holds the first run after 06:00 UTC. */
export const slotName = (now: Date) => {
  const iso = now.toISOString();
  return `${iso.slice(0, 11)}${String(Math.floor(now.getUTCHours() / 6) * 6).padStart(2, '0')}`;
};

export function writeSnapshot(dir: string, now: Date, tools: Tool[]) {
  const folder = join(dir, 'snapshots');
  mkdirSync(folder, { recursive: true });
  const path = join(folder, `${slotName(now)}.json`);
  if (!existsSync(path)) {
    writeAtomic(path, `${JSON.stringify({ at: now.toISOString(), stars: Object.fromEntries(tools.map((t) => [t.id, t.stars])) } satisfies SnapshotFile)}\n`);
  }
  for (const file of readdirSync(folder)) if (/^\d{4}-\d\d-\d\dT\d\d\.json$/.test(file) && !keepSnapshot(file.slice(0, 13), now)) rmSync(join(folder, file));
}

/** Every slot for 3 days, one a day for 40 days, then one a week. */
export function keepSnapshot(slot: string, now: Date): boolean {
  const date = new Date(`${slot}:00:00Z`);
  const age = (now.getTime() - date.getTime()) / DAY_MS;
  if (age <= 3) return true;
  if (!slot.endsWith('T00')) return false;
  return age <= 40 || date.getUTCDay() === 1;
}

export function readSnapshots(dir: string): Map<number, StarSnapshot[]> {
  const folder = join(dir, 'snapshots');
  const byId = new Map<number, StarSnapshot[]>();
  if (!existsSync(folder)) return byId;
  for (const file of readdirSync(folder).filter((f) => f.endsWith('.json')).sort().slice(-60)) {
    const snapshot = JSON.parse(readFileSync(join(folder, file), 'utf8')) as SnapshotFile;
    for (const [id, stars] of Object.entries(snapshot.stars)) {
      const list = byId.get(Number(id)) ?? [];
      list.push({ at: snapshot.at, stars });
      byId.set(Number(id), list);
    }
  }
  return byId;
}
