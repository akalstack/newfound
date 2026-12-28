import { SearchIndex } from '../../core/search.ts';
import type { Tool, WindowId } from '../../core/types.ts';
import { renderRow, type BrowseData, type Row } from '../row.ts';

const PAGE = 40;
const WINDOWS: WindowId[] = ['day', 'week', 'month'];
const form = document.querySelector<HTMLFormElement>('#filters')!;
const list = document.querySelector<HTMLOListElement>('#results')!;
const count = document.querySelector<HTMLElement>('#count')!;
const more = document.querySelector<HTMLButtonElement>('#more')!;
const risingOption = form.querySelector<HTMLOptionElement>('option[value="rising"]')!;
const root = document.documentElement.dataset.root ?? './';

const params = new URLSearchParams(location.search);
for (const [key, value] of params) {
  const field = form.elements.namedItem(key);
  if (field instanceof HTMLInputElement && field.type === 'checkbox') field.checked = value === '1';
  else if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof RadioNodeList) field.value = value;
  // An address with an unknown option falls back to "all" instead of an empty select.
  if (field instanceof HTMLSelectElement && field.selectedIndex < 0) field.selectedIndex = 0;
}

function toTool(row: Row, id: number): Tool {
  const score = Object.fromEntries(WINDOWS.map((w, i) => [w, { total: row.k[i] }]));
  return {
    id, repo: row.r, description: row.d, topics: row.t.split(' '), categories: row.c, ecosystems: row.e, intro: '', alternativeTo: [],
    claimsFast: row.f ? 'yes' : null, createdAt: new Date(row.b * 60_000).toISOString(), score,
  } as unknown as Tool;
}

async function start() {
  const response = await fetch(`${root}browse.json`);
  if (!response.ok) throw new Error(String(response.status));
  const data = (await response.json()) as BrowseData;
  const tools = data.rows.map(toTool);
  const index = new SearchIndex(tools);
  const now = new Date(data.updated);
  let shown = PAGE;

  const draw = () => {
    const f = new FormData(form);
    const text = String(f.get('q') ?? '').trim();
    const category = String(f.get('category') ?? '');
    const ecosystem = String(f.get('ecosystem') ?? '');
    const window = String(f.get('window') ?? 'week') as WindowId;
    const newest = f.get('sort') === 'new';
    const fast = f.get('fast') === '1';
    const w = Math.max(0, WINDOWS.indexOf(window)) as 0 | 1 | 2;
    const ids = text ? index.search(text, {}, now).map((h) => h.tool.id) : tools.map((t) => t.id);
    const rows = ids.map((id) => data.rows[id]!).filter((r) => (!category || r.c.includes(category)) && (!ecosystem || r.e.includes(ecosystem)) && (!fast || r.f));
    risingOption.textContent = text ? 'Best match' : 'Rising fastest';
    if (newest) rows.sort((a, b) => b.b - a.b);
    else if (!text) rows.sort((a, b) => b.k[w] - a.k[w]);

    list.innerHTML = rows.slice(0, shown).map((r) => renderRow(r, w, data.updated, data.labels, root).value).join('');
    count.textContent = rows.length ? `${rows.length.toLocaleString('en-US')} ${rows.length === 1 ? 'tool' : 'tools'}` : 'Nothing matches. Try fewer words, or clear a filter.';
    more.hidden = rows.length <= shown;

    const next = new URLSearchParams();
    for (const [k, v] of f) if (v && !(k === 'window' && v === 'week') && !(k === 'sort' && v === 'rising')) next.set(k, String(v));
    history.replaceState(null, '', next.size ? `?${next}` : location.pathname);
  };

  let timer = 0;
  form.addEventListener('input', () => {
    shown = PAGE;
    clearTimeout(timer);
    timer = setTimeout(draw, 80) as unknown as number;
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    draw();
  });
  form.addEventListener('reset', () => setTimeout(() => {
    shown = PAGE;
    draw();
  }));
  more.addEventListener('click', () => {
    const first = shown;
    shown += PAGE;
    draw();
    list.children[first]?.querySelector('a')?.focus();
  });
  form.hidden = false;
  draw();
}

start().catch(() => {
  count.textContent = 'The filters could not load. This is the current top 40; reload to try again.';
});
