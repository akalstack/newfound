import { DAYS, n, type Row } from '@/row';

/**
 * The birth line: every tool on the same 30-day axis. An amber spark marks the day the repository was created
 * and bars show the stars of each day since. Bars use a square-root scale, so a first small day stays visible.
 */
export function BirthLine({ row, updated, height = 36, className = '' }: { row: Pick<Row, 'h' | 'b'>; updated: string; height?: number; className?: string }) {
  const step = 8;
  const base = height - 4;
  const daysOld = Math.floor(Date.parse(updated) / 86_400_000) - Math.floor(row.b / 1440);
  const bornAt = DAYS - 1 - daysOld;
  // GitHub counts a star day in a time zone west of UTC, so stars can land on the day before the UTC creation date.
  const sparkAt = bornAt > 0 && row.h[bornAt - 1]! > 0 ? bornAt - 1 : bornAt;
  const max = Math.max(1, ...row.h);
  const label = `${bornAt >= 0 ? `Created ${daysOld} days ago. ` : ''}Busiest day: ${n(max)} stars.`;
  return (
    <svg className={`block h-auto w-full ${className}`} viewBox={`0 0 ${DAYS * step} ${height}`} role="img" aria-label={label}>
      <path className="fill-none stroke-white/15" strokeWidth="1.5" d={`M${Math.max(0, sparkAt) * step} ${base + 1.5}H${DAYS * step}`} />
      <g className="fill-blue-light">
        {row.h.map((v, i) => {
          if (v <= 0) return null;
          const h = Math.max(1.5, Math.sqrt(v / max) * (base - 5));
          return <rect key={i} x={i * step + 1} y={(base - h).toFixed(1)} width={step - 2} height={h.toFixed(1)} rx="1.5" />;
        })}
      </g>
      {bornAt >= 0 && <circle className="fill-spark" cx={sparkAt * step + step / 2} cy={base + 1} r="3" />}
    </svg>
  );
}

/** The large version, with its axis written out. */
export function BirthChart({ row, updated, height }: { row: Pick<Row, 'h' | 'b'>; updated: string; height: number }) {
  const recent = Date.parse(updated) / 60_000 - row.b < DAYS * 1440;
  return (
    <div>
      <p aria-hidden="true" className="mb-3 flex flex-wrap gap-x-5 text-sm text-muted-foreground"><span>Stars a day</span>{recent && <span className="flex items-center gap-1.5"><SparkDot />created</span>}</p>
      <BirthLine row={row} updated={updated} height={height} />
      <p aria-hidden="true" className="mt-2 flex justify-between text-sm text-muted-foreground"><span>30 days ago</span><span>today</span></p>
    </div>
  );
}

export function SparkDot({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`inline-block size-2 rounded-full bg-spark ${className}`} />;
}
