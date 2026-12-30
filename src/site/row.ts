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
/** Index into the 1, 7 and 30 day values of a row. */
export type WindowIndex = 0 | 1 | 2;

export const DAYS = 30;
/** How many tools the browse page lists before "Show more". */
export const PAGE = 40;
export const WINDOW_LABELS = ['24 hours', '7 days', '30 days'] as const;
export const n = (v: number) => v.toLocaleString('en-US');
export const signed = (v: number) => (v < 0 ? `−${n(-v)}` : `+${n(v)}`);
export const nameOf = (r: string) => r.slice(r.indexOf('/') + 1);
export const ownerOf = (r: string) => r.slice(0, r.indexOf('/'));

/** The four ages the whole design is built on. `to` is in hours. */
export const AGES = [
  { id: 'day', label: 'Today', span: 'under 24 hours old', to: 24 },
  { id: 'week', label: 'This week', span: '1 to 7 days old', to: 168 },
  { id: 'month', label: 'This month', span: '7 to 30 days old', to: 720 },
  { id: 'year', label: 'Earlier', span: '30 days to a year old', to: Infinity },
] as const;
export type Age = (typeof AGES)[number]['id'];

const hoursOld = (createdMinutes: number, updated: string) => Math.max(0, Date.parse(updated) / 3_600_000 - createdMinutes / 60);
export const ageOf = (createdMinutes: number, updated: string): Age => AGES.find((a) => hoursOld(createdMinutes, updated) < a.to)!.id;

/** The number and its unit, so the number can be set large. */
export function ageParts(createdMinutes: number, updated: string): [number: string, unit: string] {
  const hours = hoursOld(createdMinutes, updated);
  if (hours < 1) return ['<1', 'hour'];
  if (hours < 48) return [String(Math.floor(hours)), Math.floor(hours) === 1 ? 'hour' : 'hours'];
  return [String(Math.floor(hours / 24)), 'days'];
}
