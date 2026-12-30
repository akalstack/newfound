import type { AgeCount } from '@/data';
import { AGES, n } from '@/row';

/** The four ages as links into the browse page. */
export function AgeLinks({ counts }: { counts: AgeCount[] }) {
  return (
    <ul className="grid grid-cols-2 sm:grid-cols-4">
      {AGES.map((a) => (
        <li key={a.id} data-age={a.id}>
          <a href={`/browse/?age=${a.id}`} className="flex min-h-24 flex-col justify-between p-3.5 leading-tight decoration-2 underline-offset-4 hover:underline focus-visible:-outline-offset-3">
            <span className="heading text-xl">{a.label}</span>
            <span>{n(counts.find((c) => c.age === a.id)?.count ?? 0)} tools</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
