import { CSPProvider } from '@base-ui/react/csp-provider';
import { SearchIcon, SlidersHorizontalIcon, XIcon } from 'lucide-react';
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ToolList } from '@/components/tool-list';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Toggle } from '@/components/ui/toggle';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { createSearch, DEFAULTS, fromQuery, isDefault, toQuery, windowIndex, WINDOWS, type Filters } from '@/lib/filters';
import { cn } from '@/lib/utils';
import { n, PAGE, WINDOW_LABELS, type BrowseData } from '@/row';

export interface BrowseProps { total: number; categories: [id: string, label: string, count: number][]; ecosystems: [id: string, label: string][] }
type Change = (next: Partial<Filters>) => void;

const CONTROL = 'h-11 text-base md:h-10 md:text-sm';
const SELECT = 'w-full [&>select]:h-11 [&>select]:text-base md:[&>select]:h-10 md:[&>select]:text-sm';
const PRESSED = 'aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/85';

function Field({ label, className, children }: { label: string; className?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className={cn('grid gap-1.5', className)}>
      <label htmlFor={id} className="text-[0.8125rem] font-medium text-muted-foreground">{label}</label>
      {children(id)}
    </div>
  );
}

/** Used twice: in a row above the list on wide screens and in the sheet on phones. */
function FilterFields({ filters, change, categories, ecosystems }: { filters: Filters; change: Change } & Omit<BrowseProps, 'total'>) {
  const growth = useId();
  return (
    <>
      <Field label="What it's for" className="md:w-56">
        {(id) => (
          <NativeSelect id={id} className={SELECT} value={filters.category} onChange={(e) => change({ category: e.target.value })}>
            <NativeSelectOption value="">Anything</NativeSelectOption>
            {categories.map(([value, label, count]) => <NativeSelectOption key={value} value={value}>{`${label} (${n(count)})`}</NativeSelectOption>)}
          </NativeSelect>
        )}
      </Field>
      <Field label="Language or framework" className="md:w-44">
        {(id) => (
          <NativeSelect id={id} className={SELECT} value={filters.ecosystem} onChange={(e) => change({ ecosystem: e.target.value })}>
            <NativeSelectOption value="">Any</NativeSelectOption>
            {ecosystems.map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
          </NativeSelect>
        )}
      </Field>
      <div className="grid gap-1.5">
        <span id={growth} className="text-[0.8125rem] font-medium text-muted-foreground">Growth over</span>
        <ToggleGroup aria-labelledby={growth} className="w-full rounded-lg bg-input/30 p-1 ring-1 ring-input ring-inset md:w-fit" value={[filters.window]} onValueChange={([value]) => value && change({ window: value as Filters['window'] })}>
          {WINDOWS.map((w, i) => <ToggleGroupItem key={w} value={w} className={cn('h-11 flex-1 rounded-md px-3 text-base md:h-8 md:text-sm', PRESSED)}>{WINDOW_LABELS[i]}</ToggleGroupItem>)}
        </ToggleGroup>
      </div>
      <Toggle variant="outline" className={cn(CONTROL, 'px-3.5 md:self-end', PRESSED)} pressed={filters.fast} onPressedChange={(fast) => change({ fast })}>Says it's fast</Toggle>
    </>
  );
}

export function Browse({ total, categories, ecosystems }: BrowseProps) {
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
    ...(filters.category ? [[categories.find(([id]) => id === filters.category)?.[1] ?? filters.category, { category: '' }] as [string, Partial<Filters>]] : []),
    ...(filters.ecosystem ? [[ecosystems.find(([id]) => id === filters.ecosystem)?.[1] ?? filters.ecosystem, { ecosystem: '' }] as [string, Partial<Filters>]] : []),
    ...(filters.window !== DEFAULTS.window ? [[`Growth over ${WINDOW_LABELS[windowIndex(filters)]}`, { window: DEFAULTS.window }] as [string, Partial<Filters>]] : []),
    ...(filters.fast ? [["Says it's fast", { fast: false }] as [string, Partial<Filters>]] : []),
  ];
  const count = rows?.length ?? total;
  const tools = `${n(count)} ${count === 1 ? 'tool' : 'tools'}`;
  const status = failed ? 'Search could not load. These are the current top 40. Reload to try again.' : untouched || rows ? (count ? tools : 'No tools match') : 'Loading tools';
  const fields = { filters, change, categories, ecosystems };

  return (
    <CSPProvider disableStyleElements>
      <div data-js>
        <form role="search" onSubmit={(e) => { e.preventDefault(); search.current?.blur(); }}>
          <div className="relative">
            <SearchIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
            <Input ref={search} type="search" name="q" aria-label="Search new tools" placeholder="What do you need?" autoComplete="off" enterKeyHint="search" value={filters.q} onChange={(e) => change({ q: e.target.value })} className="h-13 rounded-xl pr-4 pl-12 text-base md:text-base" />
          </div>
          <div className="mt-4 flex items-end gap-3">
            <div className="hidden flex-wrap items-end gap-3 md:flex"><FilterFields {...fields} /></div>
            <Sheet>
              <SheetTrigger render={<Button variant="outline" className="h-11 flex-1 basis-0 gap-2 px-4 text-base md:hidden" />}>
                <SlidersHorizontalIcon aria-hidden="true" />Filters{chips.length > 0 && <Badge>{chips.length}<span className="sr-only"> active</span></Badge>}
              </SheetTrigger>
              <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl [&>[data-slot=sheet-close]:last-child]:size-11 pb-[env(safe-area-inset-bottom)]">
                <SheetHeader className="pb-0">
                  <SheetTitle className="text-lg font-bold">Filters</SheetTitle>
                  <SheetDescription>The list updates as you choose.</SheetDescription>
                </SheetHeader>
                <div className="grid gap-4 px-4"><FilterFields {...fields} /></div>
                <SheetFooter className="flex-row">
                  <Button variant="outline" className="h-11 flex-1 text-base" disabled={!chips.length} onClick={() => change({ ...DEFAULTS, q: filters.q, sort: filters.sort })}>Clear</Button>
                  <SheetClose render={<Button className="h-11 flex-2 text-base" />}>{rows ? `Show ${tools}` : 'Show tools'}</SheetClose>
                </SheetFooter>
              </SheetContent>
            </Sheet>
            <Field label="Order" className="max-md:min-w-42 max-md:flex-1 max-md:basis-0 max-md:[&>label]:sr-only md:ml-auto md:w-40 md:shrink-0">
              {(id) => (
                <NativeSelect id={id} className={SELECT} value={filters.sort} onChange={(e) => change({ sort: e.target.value as Filters['sort'] })}>
                  <NativeSelectOption value="rising">{filters.q.trim() ? 'Best match' : 'Rising fastest'}</NativeSelectOption>
                  <NativeSelectOption value="new">Newest first</NativeSelectOption>
                </NativeSelect>
              )}
            </Field>
          </div>
        </form>

        <div className="mt-5 mb-3 flex min-h-11 flex-wrap items-center gap-2 md:min-h-9">
          <p role="status" className="mr-2 text-sm text-muted-foreground">{status}</p>
          {chips.map(([label, reset]) => (
            <Button key={label} variant="secondary" className="h-11 rounded-full px-3.5 md:h-8 md:px-3" onClick={() => change(reset)}>
              <span className="sr-only">Remove filter: </span>{label}<XIcon aria-hidden="true" />
            </Button>
          ))}
          {(chips.length > 0 || filters.q) && <Button variant="ghost" className="h-11 px-3 text-blue-light md:h-8" onClick={clear}>Clear all</Button>}
        </div>

        {!untouched && data && rows && (rows.length ? (
          <div ref={list}><ToolList rows={rows.slice(0, shown)} window={windowIndex(settled)} updated={data.updated} labels={data.labels} /></div>
        ) : (
          <div className="rounded-xl border border-dashed border-white/15 px-6 py-14 text-center">
            <p className="text-lg font-semibold">No tools match{filters.q.trim() ? ` "${filters.q.trim()}"` : ' these filters'}</p>
            <p className="mx-auto mt-2 max-w-md text-muted-foreground">Try fewer or simpler words, or remove a filter. Newfound lists tools created in the last year.</p>
            <Button className="mt-6 h-11 px-5 text-base" onClick={clear}>Clear search and filters</Button>
          </div>
        ))}
      </div>
      {/* The place for this button is after the first tools, which are plain HTML outside this component. */}
      {!failed && rows && rows.length > shown && createPortal(
        <Button variant="outline" className="mt-5 h-11 w-full px-5 text-base sm:w-fit" onClick={() => { focusAt.current = shown; setShown((s) => s + PAGE); }}>Show more tools</Button>,
        document.getElementById('more')!,
      )}
    </CSPProvider>
  );
}
