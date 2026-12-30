import type { BrowseProps } from '@/components/browse';
import { Browse } from '@/components/browse';
import { Directory, SectionTitle } from '@/components/directory';
import { Island } from '@/components/island';
import { ToolList } from '@/components/tool-list';
import { buttonVariants } from '@/components/ui/button';
import type { CategoryCount } from '@/data';
import { cn } from '@/lib/utils';
import { n, type Row } from '@/row';
import { SearchForm } from './home.tsx';

export const PAGE_CLASS = 'mx-auto max-w-[74rem] px-4 pt-8 pb-20 sm:pt-12 sm:pb-28';
const TITLE = 'text-3xl leading-[1.08] font-extrabold tracking-[-0.03em] text-balance sm:text-[2.75rem]';
interface Shared { categories: CategoryCount[]; labels: Record<string, string>; updated: string }

export function Crumbs({ links }: { links: [string, string][] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-3 text-sm">
      <ol className="flex flex-wrap items-center">
        {links.map(([href, label]) => (
          <li key={href} className="flex items-center text-muted-foreground after:mx-2.5 after:text-white/30 after:content-['/'] last:after:hidden">
            <a href={href} className="inline-flex min-h-11 items-center transition-colors hover:text-foreground sm:min-h-8">{label}</a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function BrowsePage({ rows, ecosystems, total, categories, labels, updated }: Shared & { rows: Row[]; ecosystems: [string, string][]; total: number }) {
  const props: BrowseProps = { total, ecosystems, categories: categories.map((c) => [c.id, c.label, c.count]) };
  return (
    <div className={PAGE_CLASS}>
      <h1 className={cn(TITLE, 'mb-6')}>Browse new tools</h1>
      <noscript><p className="mb-6 text-muted-foreground">Search and filters need JavaScript. These are the current top {rows.length}, and every category below has its own page.</p></noscript>
      <Island id="browse" component={Browse} props={props} />
      <div id="first-tools"><ToolList rows={rows} updated={updated} labels={labels} /></div>
      <div id="more" />
      <section aria-labelledby="categories" className="mt-20">
        <SectionTitle id="categories">Categories</SectionTitle>
        <div className="mt-5"><Directory categories={categories} /></div>
      </section>
    </div>
  );
}

export function CategoryPage({ id, rows, total, categories, labels, updated }: Shared & { id: string; rows: Row[]; total: number }) {
  return (
    <div className={PAGE_CLASS}>
      <Crumbs links={[['/', 'Newfound'], ['/browse/', 'Browse']]} />
      <div className="mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div>
          <h1 className={TITLE}>{labels[id]}</h1>
          <p className="mt-3 max-w-[60ch] text-lg leading-relaxed text-muted-foreground">{total > rows.length ? `The top ${rows.length} of ${n(total)}` : `All ${n(total)}`} new tools, by growth over 7 days and project health.</p>
        </div>
        <a data-js href={`/browse/?category=${id}`} className={cn(buttonVariants({ variant: 'outline' }), 'h-11 px-5 text-base max-sm:w-full')}>Search and filter these</a>
      </div>
      <ToolList rows={rows} updated={updated} labels={labels} />
      <section aria-labelledby="categories" className="mt-20">
        <SectionTitle id="categories">Other categories</SectionTitle>
        <div className="mt-5"><Directory categories={categories} current={id} /></div>
      </section>
    </div>
  );
}

export function NotFound() {
  return (
    <div className={cn(PAGE_CLASS, 'sm:pt-24')}>
      <h1 className={TITLE}>This page isn't here</h1>
      <p className="mt-4 max-w-[56ch] text-lg leading-relaxed text-muted-foreground">Newfound keeps tools for a year and drops ones that stop growing, so a tool page can go away.</p>
      <SearchForm className="mt-8 max-w-lg" />
      <a href="/browse/" className="mt-3 inline-flex min-h-11 items-center text-blue-light underline-offset-4 hover:underline">Browse all tools</a>
    </div>
  );
}
