import type { CategoryCount } from '@/data';
import { n } from '@/row';

/** Every category as a plain link, so browsing works without JavaScript. */
export function Directory({ categories, current }: { categories: CategoryCount[]; current?: string }) {
  return (
    <ul className="gap-x-10 sm:columns-2 lg:columns-3">
      {categories.map((c) => (
        <li key={c.id} className="break-inside-avoid">
          <a href={`/category/${c.id}/`} aria-current={c.id === current ? 'page' : undefined} className="inline-flex min-h-11 items-center gap-2 py-1 leading-tight decoration-2 underline-offset-4 hover:underline aria-[current=page]:font-bold">
            {c.label} <span className="text-[0.9375rem] text-soft">{n(c.count)}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
