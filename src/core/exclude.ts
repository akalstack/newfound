import { nameOf } from './text.ts';

export interface ExcludeInput {
  repo: string; description: string; topics: string[]; fork: boolean; archived: boolean; stars: number; forks: number; language: string | null;
}

const LIST = /\b(curated (list|collection)|awesome list|list of (awesome|the best|resources|tools)|collection of (resources|links|prompts|tutorials))\b/i;
const COURSE = /\b(course|tutorials?|bootcamp|roadmap|curriculum|interview (questions|prep)|cheat ?sheets?|study guide|lecture notes|handbook|textbook|learning path|exercises|homework|from scratch in \d+ days)\b/i;
const COURSE_NOT = /\b(tool|app|platform|generator|builder|framework|library|engine|cli|editor|software)\b/i;
const SPAM = new RegExp(
  [
    'crack(ed)?', 'keygen', 'activator', 'license key', 'free download', 'aimbot', 'wallhack', 'esp hack', 'game cheats?', 'cheat (menu|engine table)', 'mod ?menu',
    '(script|roblox|luau?) executor', 'executor (free|keyless)', 'keyless', 'robux', 'v-?bucks', '(nitro|boost|gift card|account) ?generator', '(skin|pro|premium|account) unlocker', 'trial reset', 'auto[- ]?farm',
    'wallet drainer', 'seed phrase (finder|recovery)', 'airdrop (bot|claim)', 'sniper bot', 'mev bot', 'pump\\.?fun bot', 'followers? bot', 'view bot', 'betting tips',
    'free (netflix|spotify)', '(netflix|spotify|discord|roblox) premium', '(roblox|fortnite|valorant|fivem|pubg|krunker\\w*)\\b.*\\b(scripts?|hub|hack\\w*|esp|unlocker|generator|cheats?)',
  ].map((p) => `\\b${p}\\b`).join('|'),
  'i',
);
const ADULT = /\b(nsfw|hentai|futa|porn|uncensored ai (image|futa))\b/i;

/**
 * Stars with almost nobody forking are the mark of bought stars. In December 2026 about four in ten new
 * repositories above the star floor looked like this: hundreds of stars, no forks, named after commercial
 * software or game cheats. That is a common way to spread malware, so they are left out, not just ranked lower.
 */
export function suspiciousStars(r: { stars: number; forks: number; language: string | null }): boolean {
  if (r.stars >= 150) return r.forks < 5 && r.forks / r.stars < 0.005;
  return r.stars >= 40 && r.forks === 0 && (r.language === null || r.language === 'HTML' || r.language === 'CSS');
}

/** Returns a reason when the repository is not a tool, otherwise null. */
export function excludeReason(r: ExcludeInput): string | null {
  const name = nameOf(r.repo).toLowerCase();
  const topics = new Set(r.topics);
  const text = `${name.replace(/[-_]/g, ' ')} ${r.description}`;
  if (name === '.github') return 'not a tool';
  if (r.fork) return 'fork';
  if (r.archived) return 'archived';
  if (/^awesome\b|[-_]awesome$/.test(name) || topics.has('awesome') || topics.has('awesome-list') || topics.has('awesome-lists') || LIST.test(r.description)) return 'list';
  if (/^\.?dotfiles?$|[-_.]dotfiles$/.test(name) || topics.has('dotfiles')) return 'dotfiles';
  if (/(^|[-_])(course|tutorials?|bootcamp|roadmap|interview|cheatsheet|handbook)([-_]|$)/.test(name) || (COURSE.test(r.description) && !COURSE_NOT.test(r.description))) return 'course or reference';
  // "PS5 Emulator PC 2026 — Run PS5 games": the template of a large spam network.
  if (SPAM.test(text) || /^.{3,40} (free )?202\d — /.test(r.description)) return 'spam';
  if (ADULT.test(text)) return 'adult content';
  if (suspiciousStars(r)) return 'suspicious stars';
  return null;
}
