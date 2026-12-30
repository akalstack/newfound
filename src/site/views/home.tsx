import { ArrowRightIcon, SearchIcon } from 'lucide-react';
import { BirthChart } from '@/components/birth-line';
import { Directory, SectionTitle } from '@/components/directory';
import { Setup } from '@/components/setup';
import { ToolList } from '@/components/tool-list';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { CategoryCount } from '@/data';
import { cn } from '@/lib/utils';
import { n, type Row } from '@/row';

const EXAMPLES = ['PDF reader in Rust', 'voice dictation', 'OBS alternative'];
const MOMENTS: [string, string][] = [
  ['You use a name it does not recognise', 'It looks the name up first, instead of asking what you mean.'],
  ['You ask it to recommend a tool', 'It checks what came out recently, then compares that with what it already knows.'],
  ['You ask what is new', 'It lists what is rising now, by category or language, with ages and known limits.'],
];

export function SearchForm({ className }: { className?: string }) {
  return (
    <form action="/browse/" role="search" className={cn('flex gap-2', className)}>
      <div className="relative flex-1">
        <SearchIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" name="q" required aria-label="Search new tools" placeholder="What do you need?" autoComplete="off" enterKeyHint="search" className="h-12 pl-11 text-base md:text-base" />
      </div>
      <button type="submit" className={cn(buttonVariants(), 'h-12 px-5 text-base')}>Search</button>
    </form>
  );
}

export function Home({ rows, blood, categories, labels, total, updated }: { rows: Row[]; blood: Row | null; categories: CategoryCount[]; labels: Record<string, string>; total: number; updated: string }) {
  return (
    <>
      <section className="relative isolate overflow-hidden px-4 pt-12 pb-16 sm:pt-20 sm:pb-20">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute top-1/3 left-[65%] size-[44rem] -translate-1/2 rounded-full bg-primary/20 blur-[150px]" />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-b from-transparent to-background" />
        </div>
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-14">
          <div>
            <h1 className="max-w-[13ch] text-[2.25rem] leading-[1.1] font-extrabold tracking-[-0.02em] text-balance sm:text-5xl sm:leading-[1.06] sm:tracking-[-0.03em] lg:text-[3.5rem] lg:tracking-[-0.035em]">Find new tools while they're still new.</h1>
            <p className="mt-6 max-w-[52ch] text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">Newfound is a skill and MCP server that gives AI agents a fresh list of new and trending open source tools. Your agent can check it in one step before it recommends a tool, instead of piecing the answer together from web searches.</p>
            <SearchForm className="mt-8 max-w-lg" />
            <ul aria-label="Example searches" className="mt-2 flex flex-wrap gap-x-5 text-sm">
              {EXAMPLES.map((q) => <li key={q}><a href={`/browse/?q=${encodeURIComponent(q)}`} className="inline-flex min-h-11 items-center text-blue-light underline-offset-4 hover:underline">{q}</a></li>)}
            </ul>
          </div>
          <section id="setup" aria-labelledby="setup-title" className="min-w-0 scroll-mt-24">
            <Card className="gap-5 rounded-2xl p-5 shadow-2xl shadow-black/30 sm:p-6">
              <div>
                <h2 id="setup-title" className="text-xl font-bold tracking-[-0.02em]">Give it to your agent</h2>
                <p className="mt-1 text-muted-foreground">Use the skill or the MCP server. Needs Node 20 or later. No account or key.</p>
              </div>
              <Setup />
            </Card>
          </section>
        </div>
      </section>

      <section aria-labelledby="rising" className="px-4 pb-20 sm:pb-28">
        <div className="mx-auto max-w-6xl">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
            <div>
              <SectionTitle id="rising">Rising this week</SectionTitle>
              <p className="mt-2 text-muted-foreground">Repositories created in the last year, collected about once an hour.</p>
            </div>
            <a href="/browse/" className="inline-flex min-h-11 items-center font-medium text-blue-light underline-offset-4 hover:underline">Search and filter all {n(total)}</a>
          </div>
          <ToolList rows={rows} updated={updated} labels={labels} />
          <a href="/browse/" className={cn(buttonVariants(), 'mt-6 h-11 gap-2 px-5 text-base max-sm:w-full')}>Browse all tools<ArrowRightIcon aria-hidden="true" /></a>
        </div>
      </section>

      <section aria-labelledby="when" className="border-y border-border/60 bg-card/40 px-4 py-20 sm:py-28">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-2 lg:gap-20">
          <div>
            <SectionTitle id="when">When your agent looks here</SectionTitle>
            <dl className="mt-8 grid gap-6">
              {MOMENTS.map(([when, then]) => (
                <div key={when}><dt className="text-lg font-semibold tracking-[-0.01em]">{when}</dt><dd className="mt-1 max-w-[52ch] leading-relaxed text-muted-foreground">{then}</dd></div>
              ))}
            </dl>
          </div>
          {blood && (
            <figure className="self-center">
              <BirthChart row={blood} updated={updated} height={84} />
              <figcaption className="mt-6 max-w-[56ch] leading-relaxed text-muted-foreground">Someone asked an AI agent about "blood language", and it asked what they meant. <a href="/tool/anomalyco/blood/" className="text-blue-light underline underline-offset-4 hover:text-foreground">Blood</a> was 16 days old and had about 17,800 stars.</figcaption>
            </figure>
          )}
        </div>
      </section>

      <section aria-labelledby="categories" className="px-4 py-20 sm:py-28">
        <div className="mx-auto max-w-6xl">
          <SectionTitle id="categories">Browse by what they're for</SectionTitle>
          <div className="mt-6"><Directory categories={categories} /></div>
        </div>
      </section>
    </>
  );
}
