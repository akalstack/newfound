import { cn } from '@/lib/utils';
import { nameOf, ownerOf, type Row } from '@/row';

const SIZES = { small: { px: 44, box: 'size-11 rounded-[22%]', letter: 'text-lg' }, large: { px: 72, box: 'size-18 rounded-[22%]', letter: 'text-3xl' } };

/** Icons are served from our own site. The site is dark, so a dark variant always wins and dark icons get a light plate. */
export function ToolIcon({ row, size = 'small' }: { row: Pick<Row, 'r' | 'i'>; size?: keyof typeof SIZES }) {
  const { px, box, letter } = SIZES[size];
  if (!row.i) {
    const first = [...nameOf(row.r).replace(/^[^\p{L}\p{N}]+/u, '')][0]?.toUpperCase() ?? '?';
    return <span aria-hidden="true" className={cn('grid shrink-0 place-items-center bg-secondary font-bold text-blue-light', box, letter)}>{first}</span>;
  }
  const [file, dark, tone, avatar] = row.i;
  return (
    <img
      src={`/${dark || file}`}
      alt={avatar ? `Avatar of ${ownerOf(row.r)}` : `${nameOf(row.r)} logo`}
      width={px}
      height={px}
      decoding="async"
      loading={size === 'small' ? 'lazy' : undefined}
      className={cn('shrink-0 object-contain', box, !dark && tone === 'dark' && 'bg-white p-[3%]')}
    />
  );
}
