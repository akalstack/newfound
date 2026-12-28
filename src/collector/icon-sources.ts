import { nameOf } from '../core/text.ts';

export interface Pick { url: string; dark?: string }

const BADGE = /shields\.io|badgen\.net|badge|\/actions\/workflows\/|\/workflows\/.*\.svg|codecov|coveralls|star-?history|trendshift|producthunt|opencollective|sponsor|ko-?fi|buymeacoffee|discord|contrib\.rocks|visitor|hits\.|komarev|deepwiki|built[-_ ]?with|made[-_ ]?with|powered[-_ ]?by|download[-_ ]?(on|from|for)|app-?store|google-?play|get[-_ ]it[-_ ]on|deploy[-_ ]/i;
const PICTURE = /screen-?shots?|banner|hero|demo|preview|cover|social|og[-_.]|architecture|diagram|chart|graph|benchmark|header|splash|poster|thumbnail|readme\.(png|jpe?g|webp|gif)|\.(gif|mp4|mov|webm)(\?|$)/i;
const LOGO = /logo|icon|(^|[^a-z])mark([^a-z]|$)|favicon|avatar|mascot|emblem|symbol/i;

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Turns a README image address into a raw file address, or null when it is not HTTPS. */
export function rawUrl(repo: string, branch: string, src: string): string | null {
  const clean = src.trim().replace(/&amp;/g, '&');
  if (/^[a-z][a-z\d+.-]*:/i.test(clean) || clean.startsWith('//')) {
    if (!URL.canParse(clean)) return null;
    const url = new URL(clean);
    if (url.protocol !== 'https:') return null;
    const blob = url.hostname === 'github.com' && url.pathname.match(/^\/([^/]+\/[^/]+)\/(?:blob|raw)\/(.+)$/);
    return blob ? `https://raw.githubusercontent.com/${blob[1]}/${blob[2]}` : url.href;
  }
  const base = `https://raw.githubusercontent.com/${repo}/${encodeURIComponent(branch).replace(/%2F/g, '/')}/`;
  const url = new URL(clean.replace(/^\/+/, ''), base).href;
  return url.startsWith(base) ? url : null;
}

const attribute = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))?.slice(1).find((v) => v !== undefined) ?? '';

/** Logo candidates in the README header, best first. */
export function readmeIcons(repo: string, branch: string, readme: string): Pick[] {
  const header = readme.slice(0, 6000).replace(/<!--[\s\S]*?-->/g, '').replace(/```[\s\S]*?(```|$)/g, '');
  const own = squash(nameOf(repo));
  const found: { src: string; dark?: string; alt: string; width: number; at: number }[] = [];
  const taken = new Set<number>();
  for (const m of header.matchAll(/<picture\b[^>]*>([\s\S]{0,3000}?)<\/picture>/gi)) {
    const img = m[1]!.match(/<img\b[^>]*>/i)?.[0] ?? '';
    const sources = [...m[1]!.matchAll(/<source\b[^>]*>/gi)].map((s) => s[0]);
    const themed = (theme: string) => {
      const tag = sources.find((s) => new RegExp(`prefers-color-scheme:\\s*${theme}`, 'i').test(s));
      return tag ? attribute(tag, 'srcset').split(/[\s,]+/)[0] : undefined;
    };
    const src = themed('light') || attribute(img, 'src');
    const dark = themed('dark');
    if (src) found.push({ src, ...(dark && dark !== src ? { dark } : {}), alt: attribute(img, 'alt'), width: parseInt(attribute(img, 'width')) || 0, at: m.index });
    for (let i = m.index; i < m.index + m[0].length; i++) taken.add(i);
  }
  for (const m of header.matchAll(/<img\b[^>]*>/gi)) {
    if (!taken.has(m.index)) found.push({ src: attribute(m[0], 'src'), alt: attribute(m[0], 'alt'), width: parseInt(attribute(m[0], 'width') || attribute(m[0], 'height')) || 0, at: m.index });
  }
  for (const m of header.matchAll(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)/g)) if (!taken.has(m.index)) found.push({ src: m[2]!, alt: m[1]!, width: 0, at: m.index });

  return found
    .map((f) => {
      const file = f.src.split(/[?#]/)[0]!.split('/').pop() ?? '';
      const stem = file.replace(/\.[a-z]+$/i, '');
      let score = 0;
      if (/^(app-?)?(icon|logo|logomark|mark)/i.test(stem) || /[-_.](icon|logo|mark)([-_.\d]|$)/i.test(stem)) score += 6;
      else if (LOGO.test(file)) score += 4;
      if (LOGO.test(f.alt)) score += 3;
      if (own.length > 2 && squash(stem) === own) score += 4;
      if (own.length > 2 && squash(f.alt) === own) score += 2;
      if (f.width > 0 && f.width <= 200) score += 2;
      if (/word-?mark|full|horizontal|text/i.test(stem)) score -= 3;
      if (PICTURE.test(file) || PICTURE.test(f.alt)) score -= 8;
      if (BADGE.test(f.src) || BADGE.test(f.alt)) score = -99;
      return { ...f, score };
    })
    .filter((f) => f.score >= 3)
    .sort((a, b) => b.score - a.score || a.at - b.at)
    .flatMap((f) => {
      const url = rawUrl(repo, branch, f.src);
      const dark = f.dark ? rawUrl(repo, branch, f.dark) : null;
      return url ? [{ url, ...(dark ? { dark } : {}) }] : [];
    })
    .slice(0, 3);
}

const SKIP_FOLDER = /(^|\/)(node_modules|vendor|third[-_]?party|external|tests?|__tests__|golden|fixtures|examples?|samples?|templates?|integrations?|providers?|extensions?|plugins?|connectors?|marketplace|skills|benchmarks?|screenshots?|themes?|flags|emoji|avatars|partners|sponsors|clients|agents|brands|models|vendors|landing-base)\//i;

/** Logo files in the repository, best first. Paths near the top and purpose-made names win. */
export function treeIcons(repo: string, paths: string[]): string[] {
  const own = squash(nameOf(repo));
  return paths
    .flatMap((path) => {
      const file = path.split('/').pop()!;
      const m = file.match(/^(.*)\.(png|svg|webp|jpe?g)$/i);
      if (!m || SKIP_FOLDER.test(path)) return [];
      const stem = m[1]!.toLowerCase();
      const plain = squash(stem.replace(/[-_@.]?\d+(x\d+)?(@\dx)?$/i, ''));
      let score = 0;
      if (['icon', 'appicon', 'logo', 'logomark', 'logoicon', 'iconlogo'].includes(plain)) score = 12;
      else if (own.length > 2 && [`${own}icon`, `${own}logo`, `${own}mark`, `${own}logomark`, `${own}appicon`, `icon${own}`, `logo${own}`].includes(plain)) score = 13;
      else if (own.length > 2 && plain === own) score = 10;
      else if (['appletouchicon', 'androidchrome'].includes(plain)) score = 9;
      else if (plain === 'favicon') score = 8;
      else return [];
      const size = Number(stem.match(/(\d{2,4})(x\d+)?(@\dx)?$/)?.[1] ?? 0);
      if (size && size < 48) score -= 5;
      if (size >= 128) score += 1;
      if (/^svg$/i.test(m[2]!)) score += 1;
      if (/^jpe?g$/i.test(m[2]!)) score -= 2;
      score -= path.split('/').length * 0.7;
      return [{ path, score }];
    })
    .filter((p) => p.score > 3)
    .sort((a, b) => b.score - a.score || a.path.length - b.path.length)
    .slice(0, 3)
    .map((p) => `https://raw.githubusercontent.com/${repo}/HEAD/${p.path.split('/').map(encodeURIComponent).join('/')}`);
}

/** Sites whose icon belongs to the host, not to the project. */
const SHARED_HOST = /(^|\.)(github\.com|gitlab\.com|npmjs\.com|pypi\.org|crates\.io|docs\.rs|pkg\.go\.dev|huggingface\.co|arxiv\.org|youtube\.com|youtu\.be|x\.com|twitter\.com|discord\.(gg|com)|t\.me|medium\.com|substack\.com|notion\.(so|site)|google\.com|apple\.com|chromewebstore\.google\.com|marketplace\.visualstudio\.com|linkedin\.com|reddit\.com|dev\.to|skills\.sh|clawhub\.ai|smithery\.ai|glama\.ai|deepwiki\.com|readthedocs\.io|vercel\.com|producthunt\.com|bilibili\.com|feishu\.cn|qq\.com|zhihu\.com|modelscope\.cn|colab\.research\.google\.com)$/i;
export const ownHomepage = (homepage: string | null): homepage is string =>
  homepage !== null && homepage.startsWith('https://') && !SHARED_HOST.test(new URL(homepage).hostname);

/** Icon addresses in a homepage's head, best first. */
export function homepageIcons(html: string, base: string): string[] {
  const out: { url: string; score: number }[] = [];
  for (const [tag] of html.slice(0, 200_000).matchAll(/<link\b[^>]{1,2000}>/gi)) {
    const rel = attribute(tag, 'rel').toLowerCase();
    const href = attribute(tag, 'href').replace(/&amp;/g, '&');
    if (!/(^|\s)(icon|apple-touch-icon(-precomposed)?)(\s|$)/.test(rel) || !href || href.startsWith('data:') || !URL.canParse(href, base)) continue;
    const size = parseInt(attribute(tag, 'sizes')) || 0;
    const score = rel.includes('apple') ? 200 : /\.svg(\?|$)|image\/svg/i.test(href + attribute(tag, 'type')) ? 190 : /\.ico(\?|$)/i.test(href) ? 0 : Math.min(size, 512) || 40;
    const url = new URL(href, base);
    if (url.protocol === 'https:' && score >= 40) out.push({ url: url.href, score });
  }
  return [...new Set(out.sort((a, b) => b.score - a.score).map((o) => o.url))].slice(0, 2);
}
