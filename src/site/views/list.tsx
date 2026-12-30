import type { ReactNode } from 'react';
import { AgeLinks } from '@/components/age-links';
import { Browse, type BrowseProps } from '@/components/browse';
import { Directory } from '@/components/directory';
import { Island } from '@/components/island';
import { SearchForm } from '@/components/search-form';
import { ToolList } from '@/components/tool-list';
import { buttonVariants } from '@/components/ui/button';
import type { AgeCount, CategoryCount } from '@/data';
import { cn } from '@/lib/utils';
import { ageOf, ageParts, n, nameOf, type Row } from '@/row';

export const TITLE = 'heading text-[2.125rem] text-balance sm:text-[3.25rem]';
interface Shared { categories: CategoryCount[]; labels: Record<string, string>; updated: string }

export function Crumbs({ links }: { links: [string, string][] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-x-2">
        {links.map(([href, label], i) => (
          <li key={href} className={cn('flex items-center gap-2', i === 0 && 'max-sm:hidden')}>{i > 0 && <span aria-hidden="true" className={cn(i === 1 && 'max-sm:hidden')}>/</span>}<a href={href} className="text-link inline-flex min-h-11 items-center">{label}</a></li>
        ))}
      </ol>
    </nav>
  );
}

function Categories({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-labelledby="categories" className="py-16 sm:py-24">
      <h2 id="categories" className="heading mb-5 text-[1.75rem] sm:text-4xl">{title}</h2>
      {children}
    </section>
  );
}

export function BrowsePage({ rows, ecosystems, total, ages, categories, labels, updated }: Shared & { rows: Row[]; ecosystems: [string, string][]; total: number; ages: AgeCount[] }) {
  const props: BrowseProps = { total, ages, ecosystems, categories: categories.map((c) => [c.id, c.label, c.count]) };
  return (
    <div className="wrap-page pt-3 sm:pt-6">
      <h1 className={cn(TITLE, 'mb-5 sm:mb-7')}>Browse new tools</h1>
      <noscript><p className="mb-6 max-w-[70ch] text-lg leading-snug">Search and filters need JavaScript. These are the current top {rows.length}, and every category below has its own page.</p></noscript>
      <Island id="browse" component={Browse} props={props} />
      <div id="first-tools"><ToolList rows={rows} updated={updated} labels={labels} /></div>
      <div id="more" />
      <Categories title="Categories"><Directory categories={categories} /></Categories>
    </div>
  );
}

export function CategoryPage({ id, rows, newest, total, categories, labels, updated }: Shared & { id: string; rows: Row[]; newest: Row; total: number }) {
  return (
    <>
      <div data-age={ageOf(newest.b, updated)} className="pt-1 pb-9 sm:pb-12">
        <div className="wrap-page">
          <Crumbs links={[['/', 'Newfound'], ['/browse/', 'Browse']]} />
          <h1 className={cn(TITLE, 'mt-2')}>{labels[id]}</h1>
          <p className="mt-4 max-w-[62ch] text-lg leading-snug">The newest here is <a href={`/tool/${newest.r}/`} className="text-link font-bold wrap-anywhere">{nameOf(newest.r)}</a>, {ageParts(newest.b, updated).join(' ')} old. {total > rows.length ? `Below are the top ${rows.length} of ${n(total)}` : `Below are all ${n(total)}`}, by growth over 7 days and project health.</p>
          <a data-js href={`/browse/?category=${id}`} className={cn(buttonVariants({ variant: 'outline' }), 'mt-6 max-sm:w-full')}>Search and filter these</a>
        </div>
      </div>
      <div className="wrap-page pt-6">
        <ToolList rows={rows} updated={updated} labels={labels} />
        <Categories title="Other categories"><Directory categories={categories} current={id} /></Categories>
      </div>
    </>
  );
}

export function NotFound({ ages }: { ages: AgeCount[] }) {
  return (
    <div className="wrap-page pt-10 pb-20 sm:pt-20">
      <h1 className={TITLE}>This page isn’t here</h1>
      <p className="mt-4 max-w-[52ch] text-lg leading-snug">Newfound keeps tools for a year and drops ones that stop growing, so a tool page can go away.</p>
      <SearchForm className="mt-7 max-w-xl" />
      <h2 className="mt-14 mb-3 text-lg font-bold">Or start from an age</h2>
      <AgeLinks counts={ages} />
    </div>
  );
}
