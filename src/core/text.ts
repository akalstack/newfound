export const DAY_MS = 86_400_000;

/** Removes control and invisible formatting characters, then collapses whitespace. */
export function cleanLine(text: string | null | undefined, max = 300): string {
  const flat = (text ?? '')
    .replace(/[\p{Cf}\p{Cc}]/gu, (c) => (/\s/.test(c) ? ' ' : ''))
    .replace(/\s+/g, ' ')
    .trim();
  const chars = [...flat];
  return chars.length > max ? `${chars.slice(0, max - 1).join('').trimEnd()}…` : flat;
}

/** READMEs often carry a personal contact address. It does not help anyone choose a tool, so it is not republished. */
export function hideEmails(text: string): string {
  return text.replace(/(?<![\w.%+-])(?!git@)[\w.%+-]+@(?:[a-z0-9-]+\.)+(?!png\b|jpe?g\b|webp\b|svg\b|gif\b)[a-z]{2,}\b/gi, '[email]');
}

/** Escapes untrusted text for one Markdown table cell or paragraph. */
export function escapeMarkdown(text: string, max = 200): string {
  return cleanLine(text, max)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/[\\`*_{}[\]()#+\-!|~$"'=]/g, (c) => `\\${c}`)
    .replace(/:/g, '&#58;')
    .replace(/www\./gi, (w) => `${w.slice(0, 3)}&#46;`)
    .replace(/@/g, '@&#8203;');
}

const REPO = /^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9._-]+$/;
export const isRepo = (value: string) => REPO.test(value) && !/\/\.{1,2}$/.test(value);
export const repoUrl = (repo: string) => `https://github.com/${repo}`;
export const nameOf = (repo: string) => repo.slice(repo.indexOf('/') + 1);

/** Accepts owner/name or a github.com URL. */
export function parseRepo(value: string): string | null {
  const m = value.trim().match(/^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/)?([^/\s]+\/[^/\s#?]+)/i);
  const repo = m?.[1]?.replace(/\.git$/, '');
  return repo && isRepo(repo) ? repo : null;
}

/** Returns a normal http(s) URL without credentials, or null. */
export function safeUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password) return null;
    return url.href.length <= 300 ? url.href : null;
  } catch {
    return null;
  }
}

export const ageDays = (createdAt: string, now: Date) => Math.max(0, (now.getTime() - Date.parse(createdAt)) / DAY_MS);
export const isoDay = (date: Date) => date.toISOString().slice(0, 10);

export function formatAge(from: string, now: Date): string {
  const hours = Math.max(0, (now.getTime() - Date.parse(from)) / 3_600_000);
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  if (hours < 48) return `${Math.floor(hours)} h`;
  return `${Math.floor(hours / 24)} days`;
}
