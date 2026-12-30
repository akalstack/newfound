import { ArrowUpRightIcon, TriangleAlertIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { BirthChart } from '@/components/birth-line';
import { CodeBlock } from '@/components/code-block';
import { ToolIcon } from '@/components/tool-icon';
import { ToolList } from '@/components/tool-list';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { age, n, nameOf, ownerOf, signed, type Row } from '@/row';
import { categoryLabel, REPO_URL } from '../../core/config.ts';
import { repoUrl, safeUrl } from '../../core/text.ts';
import { WINDOW_DAYS, type Growth, type Tool, type WindowId } from '../../core/types.ts';
import { describe } from '../../core/view.ts';
import { Crumbs, PAGE_CLASS } from './list.tsx';

const BASIS: Record<Growth['basis'], string> = {
  'since-creation': 'all its stars, since it is younger than this', snapshots: 'measured from our dated counts', 'star-history': "measured from GitHub's star history", average: 'an estimate: total stars divided by age',
};
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const LINK = 'text-blue-light underline underline-offset-4 hover:text-foreground';

function When({ iso, time = false }: { iso: string; time?: boolean }) {
  return <time dateTime={iso}>{day.format(new Date(iso))}{time && `, ${iso.slice(11, 16)} UTC`}</time>;
}

function Section({ id, title, children, className }: { id: string; title: string; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={cn('min-w-0', className)}>
      <h2 id={id} className="mb-4 text-xl font-bold tracking-[-0.02em]">{title}</h2>
      {children}
    </section>
  );
}

export function ToolPage({ tool, row, similar, updated, labels }: { tool: Tool; row: Row; similar: Row[]; updated: string; labels: Record<string, string> }) {
  const category = tool.categories[0]!;
  const score = tool.score.week;
  const estimated = tool.growth.week.basis === 'average';
  // Homepage and docs come from the project, so only http and https addresses become links.
  const links = ([['Homepage', tool.homepage], ['Docs', tool.start?.docs], ['llms.txt', tool.start?.llmsTxt], ['Its own agent skill', tool.start?.skill]] as const)
    .flatMap(([label, url]) => { const safe = safeUrl(url); return safe ? [[label, safe] as const] : []; });
  const licence = tool.licence === 'custom' ? 'Not a standard one; read it first' : (tool.licence ?? 'None detected');
  const release = tool.latestRelease ? tool.latestRelease.tag : tool.releases === 0 ? 'None' : 'Unknown';
  const key: [string, ReactNode][] = [
    ['Stars', n(tool.stars)], [estimated ? 'Last 7 days, estimated' : 'Last 7 days', signed(tool.growth.week.stars)], ['Age', age(row.b, updated).replace(/ old$/, '')],
    ['Licence', licence], ['Latest release', release], ['Last push', <When iso={tool.pushedAt} />],
  ];
  const more: [string, ReactNode][] = [
    ['Created', <When iso={tool.createdAt} />], ['First seen by Newfound', <When iso={tool.firstSeenAt} />], ['Last updated here', <When iso={tool.updatedAt} time />],
    ['Main language, per GitHub', tool.language], ['Release date', tool.latestRelease ? <When iso={tool.latestRelease.at} /> : null], ['Forks', n(tool.forks)], ['Open issues', n(tool.openIssues)],
    ['Commits, last 30 days', tool.commits30d === null ? null : n(tool.commits30d)], ['Commit authors, last 30 days', tool.authors30d === null ? null : n(tool.authors30d)],
  ];
  const parts: [string, number, number][] = [['Growth', score.growth, 60], ['Share of stars gained this week', score.share, 15], ['Project health', score.health, 25]];
  const found = [...new Set(tool.maturity.map((m) => m.quote))];
  const quotes = found.filter((q) => !found.some((other) => other !== q && other.includes(q)));

  return (
    <div className={PAGE_CLASS}>
      <Crumbs links={[['/', 'Newfound'], ['/browse/', 'Browse'], [`/category/${category}/`, categoryLabel(category)]]} />
      <header>
        <div className="flex items-center gap-4 sm:gap-5">
          <ToolIcon row={row} size="large" />
          <div className="min-w-0">
            <h1 className="text-3xl leading-[1.1] font-extrabold tracking-[-0.03em] wrap-anywhere sm:text-[2.75rem]">{nameOf(tool.repo)}</h1>
            <p className="mt-1 text-muted-foreground wrap-anywhere">by {ownerOf(tool.repo)}</p>
          </div>
        </div>
        <p className="mt-6 max-w-[62ch] text-lg leading-relaxed text-pretty wrap-anywhere">{describe(tool) || 'This project has no description.'}</p>
        <ul aria-label="Links" className="mt-6 flex flex-wrap gap-2.5">
          <li className="max-sm:w-full"><a href={repoUrl(tool.repo)} rel="noopener" className={cn(buttonVariants(), 'h-11 gap-2 px-5 text-base max-sm:w-full')}>View on GitHub<ArrowUpRightIcon aria-hidden="true" /></a></li>
          {links.map(([label, url]) => <li key={label}><a href={url} rel="nofollow noopener" className={cn(buttonVariants({ variant: 'outline' }), 'h-11 px-4 text-base')}>{label}</a></li>)}
        </ul>
      </header>

      <Card className="mt-8 block py-0">
        <dl className="grid grid-cols-2 gap-px bg-white/9 sm:grid-cols-3 lg:grid-cols-6">
          {key.map(([label, value]) => (
            <div key={label} className="min-w-0 bg-card px-4 py-3.5"><dt className="text-[0.8125rem] text-muted-foreground">{label}</dt><dd className="mt-0.5 text-base font-semibold wrap-anywhere">{value}</dd></div>
          ))}
        </dl>
      </Card>

      <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
        <div className="grid min-w-0 content-start gap-12">
          {(quotes.length > 0 || tool.notes.length > 0) && (
            <section aria-labelledby="limits" className="rounded-xl bg-spark/8 p-5 ring-1 ring-spark/30 sm:p-6">
              <h2 id="limits" className="flex items-center gap-2 text-lg font-bold tracking-[-0.01em]"><TriangleAlertIcon aria-hidden="true" className="size-5 text-spark" />Before you use it</h2>
              {quotes.length > 0 && <><p className="mt-3 text-muted-foreground">Its README says:</p><ul className="mt-1 grid list-disc gap-1 pl-5 wrap-anywhere">{quotes.map((q) => <li key={q}><q>{q}</q></li>)}</ul></>}
              {tool.notes.length > 0 && <><p className="mt-3 text-muted-foreground">From the numbers:</p><ul className="mt-1 grid list-disc gap-1 pl-5">{tool.notes.map((c) => <li key={c}>{c[0]!.toUpperCase() + c.slice(1)}</li>)}</ul></>}
            </section>
          )}
          {tool.start?.install && (
            <Section id="start" title="Start">
              <p className="mb-3 text-muted-foreground">Its README gives this command. Read it before you run it.</p>
              <CodeBlock code={tool.start.install} />
            </Section>
          )}
          <Section id="growth" title="Growth">
            <BirthChart row={row} updated={updated} height={72} />
            <ul className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-3">
              {(Object.keys(WINDOW_DAYS) as WindowId[]).map((w) => (
                <li key={w}><strong className="text-xl font-bold">{signed(tool.growth[w].stars)}</strong> in {w === 'day' ? '1 day' : `${WINDOW_DAYS[w]} days`}<span className="mt-0.5 block text-sm text-muted-foreground">{BASIS[tool.growth[w].basis]}</span></li>
              ))}
            </ul>
          </Section>
          {tool.intro && <Section id="readme" title="From its README"><blockquote className="max-w-[70ch] leading-relaxed text-muted-foreground wrap-anywhere">{tool.intro}</blockquote></Section>}
          {tool.claimsFast && <p className="-mt-6 text-sm text-muted-foreground">The project says it is fast. Newfound has not measured that.</p>}
        </div>
        <aside className="grid min-w-0 content-start gap-12">
          <Section id="facts" title="More facts">
            <dl className="border-t text-[0.9375rem]">
              {more.map(([label, value]) => value && <div key={label} className="flex justify-between gap-4 border-b py-2.5"><dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 text-right wrap-anywhere">{value}</dd></div>)}
            </dl>
          </Section>
          <Section id="rank" title="Why it ranks here">
            <p className="leading-relaxed text-muted-foreground">It scores {score.total} of 100 for the last 7 days. This sorts lists; it does not rate quality. <a href={`${REPO_URL}/blob/main/docs/ranking.md`} className={LINK}>The formula</a></p>
            <ul className="mt-4 grid gap-3.5 text-sm">
              {parts.map(([label, value, max]) => (
                <li key={label}><div className="mb-1.5 flex justify-between gap-3"><span>{label}</span><span className="text-muted-foreground">{value} of {max}</span></div><svg aria-hidden="true" viewBox={`0 0 ${max} 1`} preserveAspectRatio="none" className="block h-1.5 w-full rounded-full bg-white/10"><rect className="fill-blue-light" width={value} height="1" /></svg></li>
              ))}
            </ul>
            {score.adjustments.map((a) => <p key={a} className="mt-3 text-sm text-muted-foreground">Adjusted {a}</p>)}
          </Section>
        </aside>
      </div>

      {similar.length > 0 && <Section id="similar" title={`Also rising in ${categoryLabel(category)}`} className="mt-16"><ToolList rows={similar} updated={updated} labels={labels} /></Section>}
    </div>
  );
}
