import { TriangleAlertIcon } from 'lucide-react';
import { LifeLine } from '@/components/life-line';
import { ToolIcon } from '@/components/tool-icon';
import { cn } from '@/lib/utils';
import { ageOf, ageParts, n, nameOf, ownerOf, signed, WINDOW_LABELS, type Row, type WindowIndex } from '@/row';

interface Shared { updated: string; labels: Record<string, string> }

/** The link covers its whole entry, so the entry is one large target. The entry needs `relative`. */
function ToolLink({ row, className }: { row: Row; className?: string }) {
  return <a href={`/tool/${row.r}/`} className={cn('wrap-anywhere decoration-2 underline-offset-3 group-hover:underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-ink', className)}>{nameOf(row.r)}</a>;
}

export function AgeText({ row, updated, className }: { row: Row; updated: string; className?: string }) {
  const [number, unit] = ageParts(row.b, updated);
  return <p className="whitespace-nowrap"><span className={cn('numeral', className)}>{number}</span> <span className="text-[0.9375rem] leading-none">{unit}<span className="sr-only"> old</span></span></p>;
}

function Gain({ row, window, className }: { row: Row; window: WindowIndex; className?: string }) {
  return (
    <p className={cn('text-[0.9375rem] leading-snug', className)}>
      <strong className="text-lg font-bold">{signed(row.g[window])}</strong> <span className="whitespace-nowrap">{row.x[window] ? 'estimated, ' : ''}in {WINDOW_LABELS[window]}</span>
    </p>
  );
}

function Limits({ row }: { row: Row }) {
  if (!row.l.length) return null;
  return <span className="inline-flex items-baseline gap-1 font-semibold"><TriangleAlertIcon aria-hidden="true" className="size-3.5 shrink-0 translate-y-0.5" />{row.l.slice(0, 2).join(', ')}</span>;
}

/** The newest tools: few, large, with the age first. */
export function FirstDayList({ rows, updated, labels }: Shared & { rows: Row[] }) {
  return (
    <ol className="grid gap-x-14 gap-y-9 lg:grid-cols-2">
      {rows.map((row) => (
        <li key={row.r} className="group relative grid grid-cols-[4.75rem_minmax(0,1fr)] gap-x-4 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
          <div><AgeText row={row} updated={updated} className="block text-[3.75rem] sm:text-[5.25rem]" /></div>
          <div className="min-w-0">
            <div className="flex items-start gap-3">
              <ToolIcon row={row} />
              <div className="min-w-0 leading-tight">
                <h3 className="text-xl font-bold sm:text-2xl"><ToolLink row={row} /></h3>
                <p className="truncate text-[0.9375rem]">{ownerOf(row.r)}</p>
              </div>
            </div>
            <p className="mt-2 line-clamp-2 max-w-[60ch] leading-snug wrap-anywhere">{row.d || 'No description.'}</p>
            <p className="mt-1.5 flex flex-wrap gap-x-4 text-[0.9375rem]"><span className="font-bold">{n(row.s)} stars</span><span>{labels[row.c[0]!] ?? 'Other'}</span><Limits row={row} /></p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Older tools take less room: no description, more columns. */
export function EarlierList({ rows, updated }: { rows: Row[]; updated: string }) {
  return (
    <ol className="grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map((row) => (
        <li key={row.r} className="group relative flex min-h-11 items-center gap-3">
          <ToolIcon row={row} />
          <div className="min-w-0 leading-snug">
            <h3 className="truncate font-bold"><ToolLink row={row} /></h3>
            <p className="text-[0.9375rem] text-soft">{ageParts(row.b, updated).join(' ')} old, {signed(row.g[1])} in 7 days</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function ToolRow({ row, window, updated, labels, swatch = true }: Shared & { row: Row; window: WindowIndex; swatch?: boolean }) {
  return (
    <li className="group relative grid grid-cols-[4.25rem_minmax(0,1fr)] gap-x-4 sm:grid-cols-[6.5rem_minmax(0,1fr)] md:grid-cols-[6.5rem_minmax(0,1fr)_11rem_8rem] md:gap-x-6 lg:grid-cols-[6.5rem_minmax(0,1fr)_16rem_8.5rem]">
      <div data-age={swatch ? ageOf(row.b, updated) : undefined} className={cn('pt-4.5 pb-4', swatch && 'px-2 sm:px-3')}><AgeText row={row} updated={updated} className="block text-[2.25rem] sm:text-[2.75rem]" /></div>
      <div className="flex min-w-0 gap-3.5 pt-3.5 pb-4.5">
        <ToolIcon row={row} className="max-sm:hidden" />
        <div className="min-w-0">
          <h3 className="leading-tight"><ToolLink row={row} className="text-lg font-bold" /> <span className="text-[0.9375rem] text-soft">{ownerOf(row.r)}</span></h3>
          <p className="mt-1 line-clamp-2 max-w-[62ch] leading-snug wrap-anywhere">{row.d || 'No description.'}</p>
          <p className="mt-1.5 flex flex-wrap gap-x-4 text-[0.9375rem] text-soft"><span>{labels[row.c[0]!] ?? 'Other'}</span><Limits row={row} /></p>
          <Gain row={row} window={window} className="mt-1 md:hidden" />
        </div>
      </div>
      <LifeLine row={row} updated={updated} className="self-center max-md:hidden" />
      <div className="self-center text-right max-md:hidden"><Gain row={row} window={window} className="[&>strong]:block" /><p className="text-[0.9375rem] text-soft">{n(row.s)} stars</p></div>
    </li>
  );
}

/** In mixed lists every row carries its own age colour, so the left edge reads as a scale of how new things are. */
export function ToolList({ rows, window = 1, updated, labels, swatch }: Shared & { rows: Row[]; window?: WindowIndex; swatch?: boolean }) {
  return <ol className={swatch === false ? '-mt-3.5 grid' : 'grid gap-0.5'}>{rows.map((r) => <ToolRow key={r.r} row={r} window={window} updated={updated} labels={labels} swatch={swatch} />)}</ol>;
}
