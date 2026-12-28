/** Markup that is already safe. Everything else put into html`` is escaped. */
export class Safe {
  constructor(readonly value: string) {}
  toString() { return this.value; }
}
type Part = Safe | string | number | null | undefined | false | Part[];

const escape = (s: string) => s.replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`);
const render = (p: Part): string =>
  p === null || p === undefined || p === false ? '' : Array.isArray(p) ? p.map(render).join('') : p instanceof Safe ? p.value : escape(String(p));

export function html(strings: TemplateStringsArray, ...parts: Part[]): Safe {
  return new Safe(strings.reduce((out, s, i) => out + s + (i < parts.length ? render(parts[i]) : ''), ''));
}
