import { TriangleAlertIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { CodeBlock } from '@/components/code-block';
import { LifeLine } from '@/components/life-line';
import { ToolIcon } from '@/components/tool-icon';
import { ToolList } from '@/components/tool-list';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ageOf, ageParts, n, nameOf, ownerOf, signed, type Row } from '@/row';
import { categoryLabel, REPO_URL } from '../../core/config.ts';
import { repoUrl, safeUrl } from '../../core/text.ts';
import { WINDOW_DAYS, type Growth, type Tool, type WindowId } from '../../core/types.ts';
import { describe } from '../../core/view.ts';
import { Crumbs } from './list.tsx';

const BASIS: Record<Growth['basis'], string> = {
  'since-creation': 'all its stars, since it is younger than this', snapshots: 'measured from our dated counts', 'star-history': "measured from GitHub's star history", average: 'an estimate: total stars divided by age',
};
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function When({ iso, time = false }: { iso: string; time?: boolean }) {
  return <time dateTime={iso}>{day.format(new Date(iso))}{time && `, ${iso.slice(11, 16)} UTC`}</time>;
}

/** One entry in the record: its name on the left, what we know on the right. */
function Entry({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-x-10 gap-y-3 border-t-2 border-ink py-7 first:border-t-0 first:pt-0 md:grid-cols-[13rem_minmax(0,1fr)] sm:py-9">
      <h2 id={id} className="heading text-xl">{title}</h2>
      <div className="min-w-0 max-w-[48rem]">{children}</div>
    </section>
  );
}

export function ToolPage({ tool, row, similar, updated, labels }: { tool: Tool; row: Row; similar: Row[]; updated: string; labels: Record<string, string> }) {
  const category = tool.categories[0]!;
  const score = tool.score.week;
  const week = tool.growth.week;
  const [age, unit] = ageParts(row.b, updated);
  // Homepage and docs come from the project, so only http and https addresses become links.
  const links = ([['Homepage', tool.homepage], ['Docs', tool.start?.docs], ['llms.txt', tool.start?.llmsTxt], ['Its own agent skill', tool.start?.skill]] as const)
    .flatMap(([label, url]) => { const safe = safeUrl(url); return safe ? [[label, safe] as const] : []; });
  const found = [...new Set(tool.maturity.map((m) => m.quote))];
  const quotes = found.filter((q) => !found.some((other) => other !== q && other.includes(q)));
  const facts: [string, ReactNode][] = [
    ['Stars', n(tool.stars)], ['Forks', n(tool.forks)], ['Open issues', n(tool.openIssues)], ['Main language, per GitHub', tool.language],
    ['Licence', tool.licence === 'custom' ? 'Not a standard one; read it first' : (tool.licence ?? 'None detected')],
    ['Latest release', tool.latestRelease ? <>{tool.latestRelease.tag}, <When iso={tool.latestRelease.at} /></> : tool.releases === 0 ? 'None' : null],
    ['Commits, last 30 days', tool.commits30d === null ? null : n(tool.commits30d)], ['Commit authors, last 30 days', tool.authors30d === null ? null : n(tool.authors30d)],
    ['Last push', <When iso={tool.pushedAt} />], ['Created', <When iso={tool.createdAt} />], ['First seen by Newfound', <When iso={tool.firstSeenAt} />], ['Last updated here', <When iso={tool.updatedAt} time />],
  ];
  const parts: [string, number, number][] = [['Growth', score.growth, 60], ['Share of stars gained this week', score.share, 15], ['Project health', score.health, 25]];
  const licence = tool.licence === 'custom' ? 'Its licence is not a standard one.' : tool.licence ? `${tool.licence} licence.` : 'No licence detected.';

  return (
    <>
      <div data-age={ageOf(row.b, updated)} className="pt-1 pb-8 sm:pb-10">
        <div className="wrap-page">
          <Crumbs links={[['/', 'Newfound'], ['/browse/', 'Browse'], [`/category/${category}/`, categoryLabel(category)]]} />
          <div className="mt-3 grid gap-x-14 gap-y-7 md:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0 max-md:order-2">
              <div className="flex items-center gap-4">
                <ToolIcon row={row} size="large" />
                <div className="min-w-0">
                  <h1 className="heading text-[2rem] wrap-anywhere sm:text-5xl">{nameOf(tool.repo)}</h1>
                  <p className="mt-1 wrap-anywhere">by {ownerOf(tool.repo)}</p>
                </div>
              </div>
              <p className="mt-5 max-w-[58ch] text-lg leading-snug text-pretty wrap-anywhere sm:text-xl">{describe(tool) || 'This project has no description.'}</p>
              <p className="mt-4 max-w-[62ch] leading-snug"><strong>{n(tool.stars)} stars</strong>, {signed(week.stars)} in the last 7 days{week.basis === 'average' && ' (estimated)'}. {licence}</p>
              <ul aria-label="Links" className="mt-6 flex flex-wrap gap-2.5">
                <li className="max-sm:w-full"><a href={repoUrl(tool.repo)} rel="noopener" className={cn(buttonVariants(), 'max-sm:w-full')}>View on GitHub</a></li>
                {links.map(([label, url]) => <li key={label}><a href={url} rel="nofollow noopener" className={buttonVariants({ variant: 'outline' })}>{label}</a></li>)}
              </ul>
            </div>
            <p className="flex items-end gap-3 max-md:order-1 md:flex-col md:items-end md:gap-0"><span className="numeral text-[7rem] sm:text-[11rem] lg:text-[14rem]">{age}</span><span className="heading text-2xl max-md:pb-0.5 sm:text-3xl">{unit} old</span></p>
          </div>
          <figure className="mt-10">
            <LifeLine row={row} updated={updated} height={30} className="max-sm:hidden" />
            <LifeLine row={row} updated={updated} height={72} className="sm:hidden" />
            <figcaption className="mt-2 flex justify-between gap-6 text-[0.9375rem]"><span>30 days ago</span><span className="text-center">Stars a day</span><span>Today</span></figcaption>
          </figure>
        </div>
      </div>

      <div className="wrap-page mt-10 sm:mt-14">
        {(quotes.length > 0 || tool.notes.length > 0) && (
          <Entry id="limits" title="Before you use it">
            {quotes.length > 0 && <><p className="flex items-center gap-2 font-bold"><TriangleAlertIcon aria-hidden="true" className="size-5" />Its README says</p><ul className="mt-2 grid gap-2 text-lg leading-snug wrap-anywhere">{quotes.map((q) => <li key={q}><q>{q}</q></li>)}</ul></>}
            {tool.notes.length > 0 && <><p className="mt-5 font-bold first:mt-0">From the numbers</p><ul className="mt-1 grid gap-1">{tool.notes.map((c) => <li key={c}>{c[0]!.toUpperCase() + c.slice(1)}</li>)}</ul></>}
          </Entry>
        )}
        {tool.start?.install && (
          <Entry id="start" title="How to get it">
            <p className="mb-3">Its README gives this command. Read it before you run it.</p>
            <CodeBlock code={tool.start.install} />
          </Entry>
        )}
        <Entry id="growth" title="How it grew">
          <dl className="grid gap-3">
            {(Object.keys(WINDOW_DAYS) as WindowId[]).map((w) => (
              <div key={w} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-baseline gap-x-4 sm:grid-cols-[7rem_8rem_minmax(0,1fr)]"><dt>{w === 'day' ? '1 day' : `${WINDOW_DAYS[w]} days`}</dt><dd className="text-xl font-bold">{signed(tool.growth[w].stars)}</dd><dd className="text-soft max-sm:col-start-2">{BASIS[tool.growth[w].basis]}</dd></div>
            ))}
          </dl>
          {tool.claimsFast && <p className="mt-5">The project says it is fast. Newfound has not measured that.</p>}
        </Entry>
        <Entry id="facts" title="Facts">
          <dl className="grid gap-x-12 gap-y-2.5 sm:grid-cols-2">
            {facts.map(([label, value]) => value && <div key={label} className="flex flex-wrap justify-between gap-x-4 leading-snug"><dt className="text-soft">{label}</dt><dd className="min-w-0 text-right font-medium wrap-anywhere">{value}</dd></div>)}
          </dl>
        </Entry>
        {tool.intro && <Entry id="readme" title="From its README"><blockquote className="max-w-[68ch] leading-relaxed wrap-anywhere">{tool.intro}</blockquote></Entry>}
        <Entry id="rank" title="Why it ranks here">
          <p className="max-w-[62ch]">It scores {score.total} of 100 for the last 7 days. This sorts lists; it does not rate quality. <a href={`${REPO_URL}/blob/main/docs/ranking.md`} className="text-link">The formula</a></p>
          <ul className="mt-4 grid gap-1.5">
            {parts.map(([label, value, max]) => <li key={label} className="flex max-w-md justify-between gap-4"><span>{label}</span><span className="font-medium">{value} of {max}</span></li>)}
          </ul>
          {score.adjustments.map((a) => <p key={a} className="mt-3">Adjusted {a}</p>)}
        </Entry>
        {similar.length > 0 && (
          <section aria-labelledby="similar" className="pt-10 pb-20 sm:pb-24">
            <h2 id="similar" className="heading mb-6 text-[1.75rem] sm:text-4xl">Also rising in {categoryLabel(category)}</h2>
            <ToolList rows={similar} updated={updated} labels={labels} />
          </section>
        )}
      </div>
    </>
  );
}
