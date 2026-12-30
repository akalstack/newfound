import { SparkDot, BirthLine } from '@/components/birth-line';
import { ToolIcon } from '@/components/tool-icon';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { age, n, nameOf, ownerOf, signed, WINDOW_LABELS, type Row, type WindowIndex } from '@/row';

const COLUMNS = 'md:grid-cols-[2.75rem_minmax(0,1fr)_13rem_7rem] lg:grid-cols-[2.75rem_minmax(0,1fr)_16rem_8rem]';

export function ToolRow({ row, window, updated, labels }: { row: Row; window: WindowIndex; updated: string; labels: Record<string, string> }) {
  return (
    <li className={`relative grid grid-cols-[2.75rem_minmax(0,1fr)_auto] gap-x-4 gap-y-1 px-4 py-4 transition-colors hover:bg-white/[0.035] has-[a:focus-visible]:bg-white/[0.035] sm:px-5 md:items-center md:gap-x-6 ${COLUMNS}`}>
      <ToolIcon row={row} />
      <div className="min-w-0 self-center max-md:contents">
        <h3 className="flex min-w-0 flex-col justify-center leading-snug font-semibold tracking-[-0.01em] sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-start sm:gap-x-2 max-md:self-center">
          {/* The link covers the whole row, so the row is one large target. */}
          <a href={`/tool/${row.r}/`} className="min-w-0 wrap-anywhere after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring">{nameOf(row.r)}</a>
          <span className="min-w-0 truncate text-sm font-normal tracking-normal text-muted-foreground">{ownerOf(row.r)}</span>
        </h3>
        <div className="min-w-0 max-md:col-span-3 max-md:row-start-2 max-md:mt-1">
          <p className="line-clamp-2 md:mt-0.5 text-[0.9375rem] leading-normal text-muted-foreground wrap-anywhere">{row.d || 'No description.'}</p>
          <ul className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.8125rem]">
            <li>{labels[row.c[0]!] ?? 'Other'}</li>
            <li className="text-muted-foreground">{age(row.b, updated)}</li>
            {row.l.slice(0, 2).map((l) => (
              <li key={l}><Badge variant="outline" className="border-spark/35 text-[#ffc966]">{l}</Badge></li>
            ))}
          </ul>
        </div>
      </div>
      <BirthLine row={row} updated={updated} className="max-md:hidden" />
      <p className="text-right text-[0.8125rem] leading-snug text-muted-foreground max-md:col-start-3 max-md:row-start-1 max-md:self-center">
        <strong className="block text-lg leading-tight font-bold tracking-[-0.01em] text-foreground">{signed(row.g[window])}</strong>
        <span className="block md:sr-only">in {WINDOW_LABELS[window]}</span>
        {row.x[window] ? <span className="block">estimated</span> : null}
        <span className="block max-md:sr-only">{n(row.s)} stars</span>
      </p>
    </li>
  );
}

export function ToolList({ rows, window = 1, updated, labels, id }: { rows: Row[]; window?: WindowIndex; updated: string; labels: Record<string, string>; id?: string }) {
  return (
    <Card id={id} className="block py-0">
      <div aria-hidden="true" className={`hidden items-center gap-x-6 border-b px-5 py-2.5 text-[0.8125rem] text-muted-foreground md:grid ${COLUMNS}`}>
        <span className="col-span-2">Tool</span>
        <span className="flex justify-between gap-2"><span className="flex items-center gap-1.5"><SparkDot />created</span><span>stars a day<span className="max-lg:hidden">, last 30 days</span></span></span>
        <span className="text-right">Last {WINDOW_LABELS[window]}</span>
      </div>
      <ol className="divide-y">
        {rows.map((r) => <ToolRow key={r.r} row={r} window={window} updated={updated} labels={labels} />)}
      </ol>
    </Card>
  );
}
