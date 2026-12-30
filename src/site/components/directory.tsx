import type { CategoryCount } from '@/data';
import { n } from '@/row';

/** Every category as a plain link, so browsing works without JavaScript. */
export function Directory({ categories, current }: { categories: CategoryCount[]; current?: string }) {
  return (
    <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
      {categories.map((c) => (
        <li key={c.id} className="border-b">
          <a href={`/category/${c.id}/`} aria-current={c.id === current ? 'page' : undefined} className="group flex min-h-12 items-center justify-between gap-4 py-2 aria-[current=page]:font-semibold aria-[current=page]:text-blue-light">
            <span className="underline-offset-4 group-hover:underline">{c.label}</span>
            <span className="text-sm text-muted-foreground">{n(c.count)}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function SectionTitle({ id, children }: { id: string; children: string }) {
  return <h2 id={id} className="text-2xl leading-tight font-extrabold tracking-[-0.03em] text-balance sm:text-3xl">{children}</h2>;
}
