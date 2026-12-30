import { CSPProvider } from '@base-ui/react/csp-provider';
import { SearchIcon, SlidersHorizontalIcon, XIcon } from 'lucide-react';
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ToolList } from '@/components/tool-list';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Toggle } from '@/components/ui/toggle';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { createSearch, DEFAULTS, fromQuery, isDefault, toQuery, windowIndex, WINDOWS, type Filters } from '@/lib/filters';
import { cn } from '@/lib/utils';
import type { AgeCount } from '@/data';
import { AGES, n, PAGE, WINDOW_LABELS, type Age, type BrowseData } from '@/row';

export interface BrowseProps { total: number; ages: AgeCount[]; categories: [id: string, label: string, count: number][]; ecosystems: [id: string, label: string][] }
type Change = (next: Partial<Filters>) => void;

function Field({ label, className, children }: { label: string; className?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className={cn('grid gap-1', className)}>
      <label htmlFor={id} className="text-[0.9375rem] font-medium">{label}</label>
      {children(id)}
    </div>
  );
}

const SHORT: Record<Age, string> = { day: 'Today', week: 'Week', month: 'Month', year: 'Earlier' };

/** The age filter is also the legend: these are the colours on the left of every row. */
function AgeFilter({ filters, change, ages, total }: { filters: Filters; change: Change } & Pick<BrowseProps, 'ages' | 'total'>) {
  const item = 'flex min-h-16 min-w-0 flex-1 flex-col items-start justify-between gap-1 border-b-6 border-transparent px-2 pt-2.5 pb-1.5 text-left leading-tight hover:border-ink/40 aria-pressed:border-ink sm:min-h-20 sm:px-3.5 sm:pt-3';
  const name = 'text-[0.9375rem] font-bold sm:heading sm:text-xl';
  return (
    <ToggleGroup aria-label="Age" className="mt-4" value={[filters.age || 'any']} onValueChange={([value]) => change({ age: value === 'any' || !value ? '' : (value as Age) })}>
      <ToggleGroupItem value="any" className={cn(item, 'bg-field')}><span className={name}>Any age</span><span className="text-[0.9375rem]">{n(total)}</span></ToggleGroupItem>
      {AGES.map((a) => (
        <ToggleGroupItem key={a.id} value={a.id} data-age={a.id} className={item}>
          <span className={name}><span className="sm:hidden">{SHORT[a.id]}</span><span className="max-sm:hidden">{a.label}</span></span>
          <span className="text-[0.9375rem]">{n(ages.find((c) => c.age === a.id)?.count ?? 0)}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** Used twice: in a row above the list on wide screens and in the sheet on phones. */
function FilterFields({ filters, change, categories, ecosystems }: { filters: Filters; change: Change } & Pick<BrowseProps, 'categories' | 'ecosystems'>) {
  return (
    <>
      <Field label="What it's for" className="md:w-60">
        {(id) => (
          <NativeSelect id={id} value={filters.category} onChange={(e) => change({ category: e.target.value })}>
            <NativeSelectOption value="">Anything</NativeSelectOption>
            {categories.map(([value, label, count]) => <NativeSelectOption key={value} value={value}>{`${label} (${n(count)})`}</NativeSelectOption>)}
          </NativeSelect>
        )}
      </Field>
      <Field label="Language or framework" className="md:w-44">
        {(id) => (
          <NativeSelect id={id} value={filters.ecosystem} onChange={(e) => change({ ecosystem: e.target.value })}>
            <NativeSelectOption value="">Any</NativeSelectOption>
            {ecosystems.map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
          </NativeSelect>
        )}
      </Field>
      <Field label="Growth over" className="md:w-34">
        {(id) => (
          <NativeSelect id={id} value={filters.window} onChange={(e) => change({ window: e.target.value as Filters['window'] })}>
            {WINDOWS.map((w, i) => <NativeSelectOption key={w} value={w}>{WINDOW_LABELS[i]}</NativeSelectOption>)}
          </NativeSelect>
        )}
      </Field>
      <Toggle className="md:self-end" pressed={filters.fast} onPressedChange={(fast) => change({ fast })}>Says it's fast</Toggle>
    </>
  );
}

export function Browse({ total, ages, categories, ecosystems }: BrowseProps) {
  const [filters, setFilters] = useState(DEFAULTS);
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [data, setData] = useState<BrowseData | null>(null);
  const [failed, setFailed] = useState(false);
  const focusAt = useRef<number | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);

  const change: Change = (next) => {
    setFilters((f) => ({ ...f, ...next }));
    setShown(PAGE);
  };
  const clear = () => {
    setFilters(DEFAULTS);
    setShown(PAGE);
    search.current?.focus();
  };

  useEffect(() => {
    setFilters(fromQuery(location.search, { categories: categories.map(([id]) => id), ecosystems: ecosystems.map(([id]) => id) }));
    setReady(true);
    fetch('/browse.json')
      .then((r) => (r.ok ? (r.json() as Promise<BrowseData>) : Promise.reject(new Error(String(r.status)))))
      .then(setData)
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    if (!ready) return;
    const query = toQuery(filters);
    history.replaceState(null, '', query ? `?${query}` : location.pathname);
  }, [ready, filters]);

  const find = useMemo(() => data && createSearch(data), [data]);
  const settled = useDeferredValue(filters);
  const rows = useMemo(() => find?.(settled) ?? null, [find, settled]);

  // The page already holds the first tools as HTML. They stay until something else is asked for.
  const untouched = isDefault(filters) && shown === PAGE;
  useEffect(() => {
    document.getElementById('first-tools')!.hidden = !untouched && !failed;
  }, [untouched, failed]);

  useEffect(() => {
    if (focusAt.current === null) return;
    list.current?.querySelectorAll<HTMLElement>('li a')[focusAt.current]?.focus();
    focusAt.current = null;
  }, [shown]);

  const chips: [string, Partial<Filters>][] = [
    ...(filters.age ? [[AGES.find((a) => a.id === filters.age)!.label, { age: '' }] as [string, Partial<Filters>]] : []),
    ...(filters.category ? [[categories.find(([id]) => id === filters.category)?.[1] ?? filters.category, { category: '' }] as [string, Partial<Filters>]] : []),
    ...(filters.ecosystem ? [[ecosystems.find(([id]) => id === filters.ecosystem)?.[1] ?? filters.ecosystem, { ecosystem: '' }] as [string, Partial<Filters>]] : []),
    ...(filters.window !== DEFAULTS.window ? [[`Growth over ${WINDOW_LABELS[windowIndex(filters)]}`, { window: DEFAULTS.window }] as [string, Partial<Filters>]] : []),
    ...(filters.fast ? [["Says it's fast", { fast: false }] as [string, Partial<Filters>]] : []),
  ];
  const inSheet = chips.length - (filters.age ? 1 : 0);
  const count = rows?.length ?? total;
  const tools = `${n(count)} ${count === 1 ? 'tool' : 'tools'}`;
  const status = failed ? 'Search could not load. These are the current top 40. Reload to try again.' : untouched || rows ? (count ? tools : 'No tools match') : 'Loading tools';
  const fields = { filters, change, categories, ecosystems };

  return (
    <CSPProvider disableStyleElements>
      <div data-js>
        <form role="search" onSubmit={(e) => { e.preventDefault(); search.current?.blur(); }}>
          <div className="relative">
            <SearchIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-5.5 -translate-y-1/2" />
            <Input ref={search} type="search" name="q" aria-label="Search new tools" placeholder="What do you need?" autoComplete="off" enterKeyHint="search" value={filters.q} onChange={(e) => change({ q: e.target.value })} className="h-14 pl-12" />
          </div>
          <AgeFilter filters={filters} change={change} ages={ages} total={total} />
          <div className="mt-4 flex items-end gap-3">
            <div className="hidden flex-wrap items-end gap-3 md:flex"><FilterFields {...fields} /></div>
            <Sheet>
              <SheetTrigger render={<Button variant="outline" className="flex-1 basis-0 md:hidden" />}>
                <SlidersHorizontalIcon aria-hidden="true" />Filters{inSheet > 0 && <span> ({inSheet}<span className="sr-only"> active</span>)</span>}
              </SheetTrigger>
              <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto border-t-2 border-ink bg-page pb-[env(safe-area-inset-bottom)]">
                <SheetHeader className="pb-0">
                  <SheetTitle>Filters</SheetTitle>
                  <SheetDescription>The list updates as you choose.</SheetDescription>
                </SheetHeader>
                <div className="grid gap-4 px-4"><FilterFields {...fields} /></div>
                <SheetFooter className="flex-row">
                  <Button variant="outline" className="flex-1" disabled={!inSheet} onClick={() => change({ ...DEFAULTS, q: filters.q, sort: filters.sort, age: filters.age })}>Clear</Button>
                  <SheetClose render={<Button className="flex-2" />}>{rows ? `Show ${tools}` : 'Show tools'}</SheetClose>
                </SheetFooter>
              </SheetContent>
            </Sheet>
            <Field label="Order" className="max-md:min-w-42 max-md:flex-1 max-md:basis-0 max-md:[&>label]:sr-only md:ml-auto md:w-42 md:shrink-0">
              {(id) => (
                <NativeSelect id={id} value={filters.sort} onChange={(e) => change({ sort: e.target.value as Filters['sort'] })}>
                  <NativeSelectOption value="rising">{filters.q.trim() ? 'Best match' : 'Rising fastest'}</NativeSelectOption>
                  <NativeSelectOption value="new">Newest first</NativeSelectOption>
                </NativeSelect>
              )}
            </Field>
          </div>
        </form>

        <div className="my-3 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1">
          <p role="status" className="text-lg font-bold">{status}</p>
          {chips.map(([label, reset]) => (
            <Button key={label} variant="ghost" className="px-0 font-medium" onClick={() => change(reset)}>
              <span className="sr-only">Remove filter: </span>{label}<XIcon aria-hidden="true" />
            </Button>
          ))}
          {(chips.length > 0 || filters.q) && <Button variant="ghost" className="px-0" onClick={clear}>Clear all</Button>}
        </div>

        {!untouched && data && rows && (rows.length ? (
          <div ref={list}><ToolList rows={rows.slice(0, shown)} window={windowIndex(settled)} updated={data.updated} labels={data.labels} /></div>
        ) : (
          <div className="border-t-2 border-ink py-10">
            <p className="heading max-w-[22ch] text-3xl wrap-anywhere">No tools match{filters.q.trim() ? ` "${filters.q.trim()}"` : ' these filters'}</p>
            <p className="mt-4 max-w-[52ch] text-lg leading-snug">Try fewer or simpler words, or remove a filter. Newfound lists tools created in the last year.</p>
            <Button className="mt-6" onClick={clear}>Clear search and filters</Button>
          </div>
        ))}
      </div>
      {/* The place for this button is after the first tools, which are plain HTML outside this component. */}
      {!failed && rows && rows.length > shown && createPortal(
        <Button variant="outline" className="mt-6 w-full sm:w-fit" onClick={() => { focusAt.current = shown; setShown((s) => s + PAGE); }}>Show more tools</Button>,
        document.getElementById('more')!,
      )}
    </CSPProvider>
  );
}
