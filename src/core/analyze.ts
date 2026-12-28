import { CATEGORIES, ECOSYSTEMS } from './config.ts';
import { cleanLine, nameOf, safeUrl } from './text.ts';
import type { Analysis, Quote, StartInfo } from './types.ts';

export interface RepoText {
  repo: string;
  description: string;
  topics: string[];
  language: string | null;
  readme: string;
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** README as plain prose lines: no HTML, badges, images, code or link targets. */
export function proseLines(readme: string): string[] {
  return readme
    .slice(0, 60_000)
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    .replace(/```[\s\S]*?(```|$)/g, '\n')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^<>]{0,2000}>/g, ' ')
    // Bounded, and never scanning past another "[": a README is untrusted and could be built to be slow to parse.
    .replace(/!\[[^[\]]{0,500}\]\([^)]{0,1000}\)/g, ' ')
    .replace(/\[([^[\]]{0,500})\]\([^)]{0,1000}\)/g, '$1')
    .split('\n')
    .map((line) => cleanLine(line.replace(/^\s*(>|[-*+]|\d+\.)\s+/, '').replace(/\[!\w+\]/g, '').replace(/[*_`]{1,3}/g, ''), 400))
    .filter(Boolean);
}

export function introOf(readme: string): string {
  const lines = proseLines(readme).filter(
    (l) => !l.startsWith('#') && !l.includes(' | ') && !/^https?:\/\/\S+$/.test(l) && l.split(' ').length >= 6,
  );
  return cleanLine(lines.slice(0, 4).join(' '), 360);
}

export function categorize(input: Omit<RepoText, 'readme'> & { intro: string }): string[] {
  // Without a description, the README introduction is the best statement of purpose.
  const says = input.description || input.intro;
  const headline = `${nameOf(input.repo).replace(/[-_]/g, ' ')}. ${says}`;
  const topics = new Set(input.topics);
  const scored = CATEGORIES.map((c, order) => {
    const topicHits = [...c.topics].filter((t) => topics.has(t)).length;
    const inHeadline = c.patterns.some((p) => p.test(headline) || p.test(says));
    const inIntro = c.patterns.some((p) => p.test(input.intro));
    // What a project says it is counts most; topics are often stuffed, so they are capped.
    return { id: c.id, order, score: (inHeadline ? 4 : 0) + Math.min(topicHits, 2) * 2 + (inIntro ? 1 : 0) };
  }).filter((c) => c.score > 0);
  scored.sort((a, b) => b.score - a.score || a.order - b.order);
  const sure = scored.filter((c) => c.score >= 2);
  if (sure.length) return sure.slice(0, 3).map((c) => c.id);
  // A passing mention of a language or a compiler does not make a project one.
  return [scored.find((c) => c.id !== 'languages')?.id ?? 'other'];
}

export function ecosystemsOf(input: Omit<RepoText, 'readme'>): string[] {
  const topics = new Set(input.topics);
  return ECOSYSTEMS.filter(
    ([, e]) =>
      (input.language !== null && e.github.includes(input.language)) ||
      e.topics.some((t) => topics.has(t)) ||
      e.words.some((w) =>
        new RegExp(`\\b(?:for|in|with|using|and|from|to) (?:the )?${escapeRegExp(w)}(?![\\w+#])`, 'i').test(input.description),
      ),
  ).map(([id]) => id);
}

const MATURITY: [string, RegExp][] = [
  ['not for production', /\b(not (yet )?(be )?(ready|suitable|recommended|intended|meant) for (use in )?production|not (yet )?production[- ]ready|do(n't| not) use (\w+ ){0,3}in production)\b/i],
  ['pre-alpha', /\bpre-?alpha\b/i],
  ['alpha', /(?<!pre-?)\balpha (software|release|stage|version|quality)\b|\b(is|in|currently|early) (an? )?(early )?alpha\b/i],
  ['beta', /\b(in|public|open|currently|early) beta\b|\bbeta (software|release|stage|version)\b/i],
  ['experimental', /\b(is|are|highly|still|an?|currently) (an? )?(\w+ )?experimental\b|\bexperimental (project|software|prototype)\b/i],
  ['early development', /\b(work in progress|early (stage|development|preview|days)|under (active|heavy) development|proof[- ]of[- ]concept|research preview)\b/i],
  ['breaking changes expected', /\b(breaking changes|no backward compatibility|(may|will|can) (\w+ )?break|apis? (may|will|can|might) change)\b/i],
  ['unaudited', /\b(unaudited|not (yet )?been (security )?audited|no security audit)\b/i],
];

export function maturityOf(description: string, readme: string): Quote[] {
  const sentences = [description, ...proseLines(readme).slice(0, 120)].flatMap((l) => l.split(/(?<=[.!?])\s+/));
  const found: Quote[] = [];
  for (const [label, pattern] of MATURITY) {
    const at = sentences.findIndex((s) => pattern.test(s));
    if (at < 0) continue;
    // "Do not use them in production" is about something named just before, not about the whole project.
    const partial = label === 'not for production' && /\b(them|these|those)\b/i.test(sentences[at]!) && at > 0;
    found.push(partial
      ? { label: 'parts not for production', quote: cleanLine(`${sentences[at - 1]} ${sentences[at]}`, 300) }
      : { label, quote: cleanLine(sentences[at]!, 200) });
  }
  return found;
}

const FAST =
  /\b(fast(er|est)?|high[- ]performance|low[- ]latency|speedy|\d+(\.\d+)?x (faster|quicker|speed\w*))\b/i;
const NOT_SPEED = /\b(fastapi|(?:turn\w*|fix\w*|respond\w*|iterat\w*) (?:\w+ ){0,3}fast|fast[- ](growing|iteration|moving|track|paced|forward|changing))\b/gi;

export function claimsFastOf(description: string, readme: string): string | null {
  const sentences = [description, ...proseLines(readme).slice(0, 15)].flatMap((l) => l.split(/(?<=[.!?])\s+/));
  const hit = sentences.find((s) => FAST.test(s.replace(NOT_SPEED, '')));
  return hit ? cleanLine(hit, 200) : null;
}

export function alternativesOf(description: string, intro: string, topics: string[]): string[] {
  const names = new Set<string>();
  const add = (raw: string | undefined) => {
    const name = (raw ?? '')
      .replace(/^(the|a|an|tools like|apps like|proprietary|expensive|popular|commercial|paid)\s+/i, '')
      .replace(/['’]s$|[.]+$/g, '')
      .trim()
      .toLowerCase();
    if (name.length > 1 && name.length <= 40 && !/^(mac(os)?|windows|linux|ios|android|iphone|web|teams|developers|agents|open|free|self|source|open source|existing|other|it|them|this|native|local|lightweight|modern|great|better|good|fast|traditional|cloud|saas)$/.test(name)) names.add(name);
  };
  const NAME = "[A-Z0-9][\\w.+#]*(?: [A-Z][\\w.+#]*){0,2}";
  for (const text of [description, intro]) {
    const list = new RegExp(`\\b(?:[Aa]lternatives? (?:to|for)|[Rr]eplacements? (?:for|of)|[Rr]eplaces?|[Ii]nstead of) (?:the )?(${NAME}(?:(?:, | and | or |, and |, or |/| & )${NAME})*)`, 'g');
    for (const m of text.matchAll(list)) m[1]!.split(/, and |, or |, | and | or |\/| & /).forEach(add);
    for (const m of text.matchAll(new RegExp(`(${NAME})[- ][Aa]lternative\\b`, 'g'))) add(m[1]);
  }
  for (const t of topics) if (t.endsWith('-alternative')) add(t.slice(0, -12).replace(/-/g, ' '));
  return [...names].slice(0, 12);
}

const INSTALL =
  /^(?:sudo )?(?:curl\s.*\|\s*(?:sudo )?(?:ba|z)?sh|wget\s.*\|\s*(?:sudo )?(?:ba|z)?sh|irm\s.*\|\s*iex|brew install|npm (?:i|install|create)|npx|pnpm (?:add|dlx|install \S)|yarn (?:global )?add|bun(?:x| add| install -g)|cargo (?:install|add)|pip3? install|pipx install|uv (?:tool install|add|pip install)|uvx|go install|go get|docker (?:run|pull)|composer (?:require|global require|create-project)|gem install|winget install|scoop install|choco install|apt(?:-get)? install|yay -S|paru -S|nix (?:run|profile)|claude (?:mcp add|plugin)|\/plugin )/i;

export function installOf(readme: string): string | null {
  let inBlock = false;
  for (const raw of readme.slice(0, 200_000).split('\n')) {
    const line = raw.slice(0, 1000).trim().replace(/^[$>%]\s+/, '');
    if (line.startsWith('```')) inBlock = !inBlock;
    else if (inBlock && INSTALL.test(line) && !line.endsWith('\\')) return cleanLine(line, 240);
  }
  return null;
}

export function startInfo(args: {
  repo: string; branch: string; readmePath: string | null; readme: string; homepage: string | null; rootEntries: string[];
}): StartInfo {
  const blob = `https://github.com/${args.repo}/blob/${args.branch}/`;
  const root = new Map(args.rootEntries.map((e) => [e.toLowerCase(), e]));
  const resolve = (href: string) => {
    if (/^https?:/i.test(href)) return safeUrl(href);
    if (/^[a-z][a-z\d+.-]*:|^#|^\/\//i.test(href)) return null;
    const url = safeUrl(new URL(href.replace(/^\/+/, ''), blob).href);
    return url?.startsWith(`https://github.com/${args.repo}/`) ? url : null;
  };
  let docs: string | null = null;
  let llmsTxt = root.has('llms.txt') ? resolve(root.get('llms.txt')!) : null;
  for (const m of args.readme.matchAll(/(?<!!)\[([^\]\n]{1,80})\]\(\s*<?([^)\s>]+)/g)) {
    const [, text, href] = m as unknown as [string, string, string];
    if (!docs && /\b(docs|documentation|guide|getting started|quick ?start|manual)\b/i.test(text) && !href.startsWith('#')) docs = resolve(href);
    if (!llmsTxt && /llms(-full)?\.txt$/i.test(href)) llmsTxt = resolve(href);
  }
  const skill = root.get('skill.md') ?? root.get('skills') ?? root.get('.claude-plugin') ?? null;
  return {
    readme: args.readmePath ? resolve(args.readmePath) : null,
    docs: docs ?? null,
    install: installOf(args.readme),
    llmsTxt,
    skill: skill ? `https://github.com/${args.repo}/${skill.toLowerCase() === 'skill.md' ? 'blob' : 'tree'}/${args.branch}/${skill}` : null,
  };
}

export function analyze(input: RepoText): Analysis & { intro: string } {
  const intro = introOf(input.readme);
  return {
    intro,
    categories: categorize({ ...input, intro }),
    ecosystems: ecosystemsOf(input),
    maturity: maturityOf(input.description, input.readme),
    claimsFast: claimsFastOf(input.description, input.readme),
    alternativeTo: alternativesOf(input.description, intro, input.topics),
  };
}
