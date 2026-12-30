import { cn } from '@/lib/utils';
import { nameOf, ownerOf, type Row } from '@/row';

const SIZES = { small: { px: 44, box: 'size-11', letter: 'text-xl' }, large: { px: 72, box: 'size-16 sm:size-18', letter: 'text-3xl' } };

/** Icons are served from our own site. See-through icons that would vanish in one theme get a plate of the other. */
export function ToolIcon({ row, size = 'small', className }: { row: Pick<Row, 'r' | 'i'>; size?: keyof typeof SIZES; className?: string }) {
  const { px, box, letter } = SIZES[size];
  const shape = cn('block shrink-0 overflow-hidden rounded-lg bg-field', box, className);
  if (!row.i) {
    const first = [...nameOf(row.r).replace(/^[^\p{L}\p{N}]+/u, '')][0]?.toUpperCase() ?? '?';
    return <span aria-hidden="true" className={cn(shape, 'numeral grid place-items-center', letter)}>{first}</span>;
  }
  const [file, dark, tone, avatar] = row.i;
  const plate = tone === 'dark' ? 'bg-white p-1' : tone === 'light' ? 'bg-[#1d1e21] p-1 dark:bg-[#222326]' : '';
  return (
    <picture className={cn(shape, plate)}>
      {dark && <source media="(prefers-color-scheme: dark)" srcSet={`/${dark}`} />}
      <img src={`/${file}`} alt={avatar ? `Avatar of ${ownerOf(row.r)}` : `${nameOf(row.r)} logo`} width={px} height={px} decoding="async" loading={size === 'small' ? 'lazy' : undefined} className="size-full object-contain" />
    </picture>
  );
}
