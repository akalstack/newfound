import { html, type Safe } from './html.ts';

/** One tool as the list needs it. Short keys, because every tool is sent to the browser for filtering. */
export interface Row {
  /** owner/name */ r: string;
  /** description */ d: string;
  /** categories */ c: string[];
  /** ecosystems */ e: string[];
  /** topics */ t: string;
  /** stars */ s: number;
  /** created, unix minutes */ b: number;
  /** stars gained in 1, 7 and 30 days */ g: [number, number, number];
  /** 1 where that growth is an estimate */ x: [number, number, number];
  /** scores */ k: [number, number, number];
  /** stars per day for the last 30 days, oldest first */ h: number[];
  /** icon: file, dark file, tone, 1 when it is the owner's avatar */ i: [string, string, string, number] | null;
  /** limits */ l: string[];
  /** claims to be fast */ f: 0 | 1;
}
export interface BrowseData { updated: string; labels: Record<string, string>; rows: Row[] }

export const DAYS = 30;
export const n = (v: number) => v.toLocaleString('en-US');
export const signed = (v: number) => (v < 0 ? `−${n(-v)}` : `+${n(v)}`);
const name = (r: string) => r.slice(r.indexOf('/') + 1);
const owner = (r: string) => r.slice(0, r.indexOf('/'));

export function age(createdMinutes: number, updated: string): string {
  const hours = Math.max(0, Date.parse(updated) / 3_600_000 - createdMinutes / 60);
  if (hours < 1) return 'under an hour old';
  if (hours < 48) return `${Math.floor(hours)} ${Math.floor(hours) === 1 ? 'hour' : 'hours'} old`;
  return `${Math.floor(hours / 24)} days old`;
}

export function icon(row: Pick<Row, 'r' | 'i'>, root: string, size: 'small' | 'large' = 'small'): Safe {
  const px = size === 'large' ? 72 : 44;
  const box = (tone: string, inner: Safe) => html`<span class="icon icon-${size}${tone ? ` tone-${tone}` : ''}">${inner}</span>`;
  if (!row.i) return box('', html`<span class="letter" aria-hidden="true">${[...name(row.r).replace(/^[^\p{L}\p{N}]+/u, '')][0]?.toUpperCase() ?? '?'}</span>`);
  const [file, dark, tone, avatar] = row.i;
  const alt = avatar ? `Avatar of ${owner(row.r)}` : `${name(row.r)} logo`;
  const lazy = size === 'small' ? html` loading="lazy"` : null;
  if (!dark) return box(tone, html`<img src="${root}${file}" alt="${alt}" width="${px}" height="${px}" decoding="async"${lazy}>`);
  return box('', html`<picture><source media="(prefers-color-scheme: dark)" srcset="${root}${dark}"><img src="${root}${file}" alt="${alt}" width="${px}" height="${px}" decoding="async"${lazy}></picture>`);
}

/**
 * The birth line: every tool on the same 30-day axis. An amber spark marks the day the repository was created
 * and bars show the stars of each day since. Bars use a square-root scale, so a first small day stays visible.
 */
export function birthLine(row: Pick<Row, 'h' | 'b' | 'r'>, updated: string, height = 36): Safe {
  const step = 8;
  const base = height - 4;
  const today = Math.floor(Date.parse(updated) / 86_400_000);
  const bornAt = DAYS - 1 - (today - Math.floor(row.b / 1440));
  // GitHub counts a star day in a time zone west of UTC, so stars can land on the day before the UTC creation date.
  const sparkAt = bornAt > 0 && row.h[bornAt - 1]! > 0 ? bornAt - 1 : bornAt;
  const max = Math.max(1, ...row.h);
  const bars = row.h.map((v, i) => {
    if (v <= 0) return null;
    const h = Math.max(1.5, Math.sqrt(v / max) * (base - 5));
    return html`<rect x="${i * step + 1}" y="${(base - h).toFixed(1)}" width="${step - 2}" height="${h.toFixed(1)}" rx="1.5"/>`;
  });
  const from = Math.max(0, sparkAt) * step;
  return html`<svg class="line" viewBox="0 0 ${DAYS * step} ${height}" role="img" aria-label="${
    bornAt >= 0 ? `Created ${today - Math.floor(row.b / 1440)} days ago. ` : ''}Busiest day: ${n(max)} stars."><path class="axis" d="M${from} ${base + 1.5}H${DAYS * step}"/>${bars}${
    bornAt >= 0 ? html`<circle class="spark" cx="${sparkAt * step + step / 2}" cy="${base + 1}" r="3"/>` : null}</svg>`;
}

export function renderRow(row: Row, window: 0 | 1 | 2, updated: string, labels: Record<string, string>, root: string): Safe {
  const label = ['24 hours', '7 days', '30 days'][window]!;
  return html`<li class="row">${icon(row, root)}<div class="what"><h3><a href="${root}tool/${row.r}/">${name(row.r)}</a> <span class="owner">${owner(row.r)}</span></h3><p>${row.d || 'No description.'}</p><ul class="tags"><li>${labels[row.c[0]!] ?? 'Other'}</li><li>${age(row.b, updated)}</li>${row.l.slice(0, 2).map((l) => html`<li class="limit">${l}</li>`)}</ul></div>${birthLine(row, updated)}<p class="gain"><strong>${signed(row.g[window])}</strong><span>${row.x[window] ? 'estimated, ' : ''}in ${label}</span><span>${n(row.s)} stars</span></p></li>`;
}
