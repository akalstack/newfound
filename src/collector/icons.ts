import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import type { Icon, IconSource, Tool } from '../core/types.ts';
import { mapLimit, type GitHub } from './github.ts';
import { homepageIcons, ownHomepage, treeIcons, type Pick } from './icon-sources.ts';
import { safeFetch } from './safe-fetch.ts';

export const ICON_SIZE = 128;
const RECHECK_DAYS = 30;

/** File type from its first bytes. The server's content type is not trusted. */
export function sniff(body: Buffer): 'png' | 'jpeg' | 'webp' | 'gif' | 'svg' | null {
  if (body.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff) return 'jpeg';
  if (body.toString('latin1', 0, 4) === 'RIFF' && body.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  if (/^GIF8[79]a/.test(body.toString('latin1', 0, 6))) return 'gif';
  const head = body.toString('utf8', 0, 2000).replace(/^\uFEFF/, '');
  return /^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>[]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(head) ? 'svg' : null;
}

export interface Drawn { webp: Buffer; tone: Icon['tone'] }

/** Redraws an image as a small square WebP. Returns null when it is not usable as an icon. */
export async function draw(body: Buffer): Promise<Drawn | null> {
  const type = sniff(body);
  if (!type || (type === 'svg' && (body.length > 512_000 || /<!ENTITY/i.test(body.toString('utf8'))))) return null;
  const options = { limitInputPixels: 25_000_000, failOn: 'error', pages: 1 } as const;
  let source = body;
  if (type === 'svg') {
    const { width = 0, height = 0 } = await sharp(body, options).metadata();
    if (!width || !height || Math.max(width, height) > 10_000) return null;
    source = await sharp(body, { ...options, density: Math.min(2400, Math.max(1, (72 * 256) / Math.max(width, height))) }).png().toBuffer();
  }
  const base = sharp(source, options).timeout({ seconds: 10 }).rotate().ensureAlpha();
  // Cut empty edges first, so the shape itself decides whether it is square enough.
  const trimmed = await base.clone().trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 5 }).png().toBuffer({ resolveWithObject: true }).catch(() => null);
  if (!trimmed) return null;
  const { width, height } = trimmed.info;
  if (Math.min(width, height) < 24 || Math.max(width, height) / Math.min(width, height) > 1.6) return null;
  const square = sharp(trimmed.data).resize(ICON_SIZE, ICON_SIZE, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } });
  const { data } = await square.clone().raw().toBuffer({ resolveWithObject: true });
  const { opaque, tone } = readTone(data);
  if (opaque < 0.02) return null;
  return { webp: await square.webp({ quality: 82, alphaQuality: 90 }).toBuffer(), tone };
}

/** Share of the square that is filled, and whether a see-through icon has large parts that vanish on a light or dark page. */
export function readTone(rgba: Buffer): { opaque: number; tone: Icon['tone'] } {
  let filled = 0, light = 0, dark = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3]! < 128) continue;
    filled++;
    const luminance = 0.2126 * rgba[i]! + 0.7152 * rgba[i + 1]! + 0.0722 * rgba[i + 2]!;
    if (luminance > 215) light++;
    if (luminance < 50) dark++;
  }
  const opaque = filled / (rgba.length / 4);
  if (opaque > 0.85) return { opaque, tone: undefined };
  return { opaque, tone: dark > light && dark / filled > 0.3 ? 'dark' : light > dark && light / filled > 0.5 ? 'light' : undefined };
}

export interface IconJob { tool: Tool; ownerId: number | null; readme: Pick[] }

export const iconKey = (job: IconJob, override?: string) =>
  createHash('sha256').update(JSON.stringify([job.readme, job.tool.homepage, job.ownerId, override ?? null])).digest('hex').slice(0, 12);

export async function collectIcons(gh: GitHub, dir: string, jobs: IconJob[], overrides: Record<string, string>, options: { coreReserve: number; deadline: number }, now: Date, log: (m: string) => void): Promise<void> {
  const folder = join(dir, 'icons');
  mkdirSync(folder, { recursive: true });

  const load = async (url: string) => draw((await safeFetch(url, { maxBytes: 3_000_000 })).body).catch(() => null);
  const save = (drawn: Drawn) => {
    const file = `${createHash('sha256').update(drawn.webp).digest('hex').slice(0, 16)}.webp`;
    if (!existsSync(join(folder, file))) writeFileSync(join(folder, file), drawn.webp);
    return `icons/${file}`;
  };

  await mapLimit(jobs, 12, async (job) => {
    const { tool } = job;
    const override = overrides[tool.repo.toLowerCase()];
    const key = iconKey(job, override);
    if (tool.icon?.key === key && now.getTime() - Date.parse(tool.icon.checkedAt) < RECHECK_DAYS * 86_400_000) return;
    if (Date.now() > options.deadline) return;
    const attempt = async (source: IconSource, pick: Pick): Promise<boolean> => {
      const main = await load(pick.url).catch(() => null);
      if (!main) return false;
      const dark = pick.dark ? await load(pick.dark).catch(() => null) : null;
      tool.icon = { source, path: save(main), ...(dark ? { dark: save(dark) } : main.tone ? { tone: main.tone } : {}), from: pick.url, key, checkedAt: now.toISOString() };
      return true;
    };
    try {
      if (override && override !== 'none' && (await attempt('override', { url: override }))) return;
      if (override !== 'none') {
        for (const pick of job.readme) if (await attempt('readme', pick)) return;
        // Out of requests: leave the icon for a later run instead of settling for a worse one.
        if (gh.coreRemaining <= options.coreReserve) return;
        const { data } = await gh.get<{ tree: { path: string; type: string; mode: string }[] }>(`/repos/${tool.repo}/git/trees/HEAD?recursive=1`);
        const files = (data?.tree ?? []).filter((e) => e.type === 'blob' && e.mode !== '120000').map((e) => e.path);
        for (const url of treeIcons(tool.repo, files)) if (await attempt('repo', { url })) return;
        if (ownHomepage(tool.homepage)) {
          const page = await safeFetch(tool.homepage, { maxBytes: 2_000_000 }).catch(() => null);
          for (const url of page ? homepageIcons(page.body.toString('utf8'), page.url) : []) if (await attempt('homepage', { url })) return;
        }
        if (job.ownerId && (await attempt('avatar', { url: `https://avatars.githubusercontent.com/u/${job.ownerId}?s=${ICON_SIZE}&v=4` }))) return;
      }
    } catch (error) {
      log(`Icon for ${tool.repo}: ${(error as Error).message}`);
    }
    tool.icon = { source: 'generated', path: null, from: null, key, checkedAt: now.toISOString() };
  });
}

export function pruneIcons(dir: string, tools: Tool[]) {
  const folder = join(dir, 'icons');
  if (!existsSync(folder)) return;
  const used = new Set(tools.flatMap((t) => [t.icon?.path, t.icon?.dark]));
  for (const file of readdirSync(folder)) if (!used.has(`icons/${file}`)) rmSync(join(folder, file));
}
