import type { ReactNode } from 'react';
import { CodeBlock } from '@/components/code-block';
import { Directory } from '@/components/directory';
import { SearchForm } from '@/components/search-form';
import { Setup } from '@/components/setup';
import { EarlierList, FirstDayList, ToolList } from '@/components/tool-list';
import { buttonVariants } from '@/components/ui/button';
import type { CategoryCount } from '@/data';
import { cn } from '@/lib/utils';
import { AGES, n, type Age, type Row } from '@/row';

const EXAMPLES = ['PDF reader in Rust', 'voice dictation', 'OBS alternative'];
const MOMENTS: [string, string][] = [
  ['You use a name it does not recognise.', 'It looks the name up first, instead of asking what you mean.'],
  ['You ask it to recommend a tool.', 'It checks what came out recently, then compares that with what it already knows.'],
  ['You ask what is new.', 'It lists what is rising now, by category or language, with ages and known limits.'],
];

export interface AgeGroup { age: Age; count: number; rows: Row[] }

function Band({ group, children }: { group: AgeGroup; children: ReactNode }) {
  const { id, label, span } = AGES.find((a) => a.id === group.age)!;
  return (
    <section aria-labelledby={`age-${id}`} data-age={id} className="pt-7 pb-12 sm:pt-9 sm:pb-14">
      <div className="wrap-page">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6">
          <h2 id={`age-${id}`} className="heading text-[1.75rem] sm:text-4xl">{label}</h2>
          <p className="text-[0.9375rem] sm:text-base">{span}, <a href={`/browse/?age=${id}`} className="text-link inline-flex min-h-11 items-center">see all {n(group.count)}</a></p>
        </div>
        {children}
      </div>
    </section>
  );
}

export function Home({ groups, categories, labels, updated }: { groups: AgeGroup[]; categories: CategoryCount[]; labels: Record<string, string>; updated: string }) {
  const shared = { updated, labels };
  return (
    <>
      <div data-age="day" className="pt-3 pb-2 sm:pt-6">
        <div className="wrap-page grid gap-x-14 gap-y-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] ">
          <h1 className="heading max-w-[24ch] text-[2.125rem] text-balance sm:text-5xl lg:col-span-2 lg:text-6xl">Find new tools while they’re still new.</h1>
          <div>
            <SearchForm className="max-w-xl sm:mt-2" />
            <ul aria-label="Example searches" className="mt-1 flex flex-wrap gap-x-5 max-sm:hidden">
              {EXAMPLES.map((q) => <li key={q}><a href={`/browse/?q=${encodeURIComponent(q)}`} className="text-link inline-flex min-h-11 items-center">{q}</a></li>)}
            </ul>
          </div>
          <div>
            <p className="max-w-[60ch] leading-snug sm:text-lg">Newfound is a skill and MCP server that gives AI agents a fresh list of new and trending open source tools. <a href="#setup" className="text-link font-semibold sm:hidden">Set up your agent</a></p>
            <div className="mt-4 max-w-xl max-sm:hidden">
              <CodeBlock code="npx skills add akalstack/newfound" />
              <a href="#setup" className="text-link inline-flex min-h-11 items-center">MCP server and other agents</a>
            </div>
          </div>
        </div>
      </div>

      {groups.map((group) => (
        <Band key={group.age} group={group}>
          {group.age === 'day' && <FirstDayList rows={group.rows} {...shared} />}
          {(group.age === 'week' || group.age === 'month') && <ToolList rows={group.rows} swatch={false} {...shared} />}
          {group.age === 'year' && <EarlierList rows={group.rows} updated={updated} />}
        </Band>
      ))}

      <section id="setup" aria-labelledby="setup-title" className="scroll-mt-4 py-14 sm:py-20">
        <div className="wrap-page grid gap-x-16 gap-y-9 lg:grid-cols-2">
          <div>
            <h2 id="setup-title" className="heading text-[1.75rem] sm:text-4xl">Give it to your agent</h2>
            <p className="mt-4 max-w-[52ch] text-lg leading-snug">Your agent can check the list in one step before it recommends a tool, instead of piecing the answer together from web searches.</p>
            <dl className="mt-7 grid max-w-[56ch] gap-4">
              {MOMENTS.map(([when, then]) => <div key={when}><dt className="font-bold">{when}</dt><dd className="text-soft">{then}</dd></div>)}
            </dl>
          </div>
          <div className="min-w-0">
            <Setup />
            <p className="mt-4 text-soft">Use the skill or the MCP server. Needs Node 20 or later. No account or key.</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="categories" className="pb-16 sm:pb-24">
        <div className="wrap-page">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <h2 id="categories" className="heading text-[1.75rem] sm:text-4xl">Browse by what they’re for</h2>
            <a href="/browse/" className={cn(buttonVariants({ variant: 'outline' }), 'max-sm:w-full')}>Browse all tools</a>
          </div>
          <Directory categories={categories} />
        </div>
      </section>
    </>
  );
}
