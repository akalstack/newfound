import { cn } from '@/lib/utils';
import { DAYS, n, type Row } from '@/row';

/**
 * The last 30 days of one tool. Nothing is drawn before it existed; a tall line marks the day it was created, and
 * bars show the stars of each day since, on a square-root scale so a small first day stays visible.
 */
export function LifeLine({ row, updated, height = 40, className }: { row: Pick<Row, 'h' | 'b'>; updated: string; height?: number; className?: string }) {
  const step = 8;
  const base = height - 2;
  const daysOld = Math.floor(Date.parse(updated) / 86_400_000) - Math.floor(row.b / 1440);
  const bornAt = DAYS - 1 - daysOld;
  // GitHub counts a star day in a time zone west of UTC, so stars can land on the day before the UTC creation date.
  const start = bornAt > 0 && row.h[bornAt - 1]! > 0 ? bornAt - 1 : bornAt;
  const from = Math.max(0, start) * step;
  const max = Math.max(1, ...row.h);
  const label = `${bornAt >= 0 ? `Created ${daysOld} days ago. ` : ''}Busiest day: ${n(max)} stars.`;
  return (
    <svg className={cn('block h-auto w-full fill-current', className)} viewBox={`0 0 ${DAYS * step} ${height}`} role="img" aria-label={label}>
      {row.h.map((v, i) => {
        if (v <= 0) return null;
        const h = Math.max(2, Math.sqrt(v / max) * (base - 4));
        return <rect key={i} x={i * step + 2.5} y={(base - h).toFixed(1)} width={step - 2.5} height={h.toFixed(1)} />;
      })}
      <rect x={from} y={base} width={DAYS * step - from} height="2" />
      {bornAt >= 0 && <rect data-born x={from} y="0" width="1.5" height={height} />}
    </svg>
  );
}
