'use client';

import { useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Dialog, Popover } from 'radix-ui';
import { Button, buttonVariants } from '@/components/ui/button';
import { ChevronDown, Funnel, Search, X } from '@/components/ui/icons';
import { cn } from '@/lib/cn';
import { yearRangeLabel } from './year-range';

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterSelectConfig {
  name: string;
  /** Shown in the chip, e.g. "Phase". The chip reads "Phase: All". */
  label: string;
  options: FilterOption[];
  /** Text of the empty option, e.g. "All" or "Any". */
  anyLabel?: string;
}

const FIRST_YEAR = 1950;

const chipClasses =
  'flex h-10 items-center gap-1.5 whitespace-nowrap rounded-md border border-line bg-surface px-3 text-[13.5px] font-medium leading-none text-ink';

const selectClasses =
  'h-11 w-full rounded-md border border-line bg-surface px-3 text-[14px] font-normal text-ink';

/**
 * Search box plus filter chips for list pages; on narrow screens the chips move into a sheet. State lives in the URL (?q=&phase=&page=), so a
 * filtered view can be shared and the server renders it. A chip is a native <select> under a
 * styled label, which keeps keyboard and screen-reader behaviour for free.
 */
export function ListFilters({
  searchLabel,
  searchPlaceholder,
  selects,
  yearLabel,
}: {
  searchLabel: string;
  searchPlaceholder: string;
  selects: FilterSelectConfig[];
  /** Shows a "from year - to year" chip with this label. */
  yearLabel?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const searchRef = useRef<HTMLInputElement>(null);
  const q = params.get('q') ?? '';
  const active = ['q', ...selects.map((s) => s.name), 'yearFrom', 'yearTo'].some((name) =>
    params.get(name),
  );

  function navigate(changes: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    // A new filter starts at the first page of the newest dataset.
    for (const key of ['page', 'selected', 'version', 'notice']) next.delete(key);
    const text = next.toString();
    router.push(text ? `${pathname}?${text}` : pathname);
  }

  function onSearch(event: FormEvent) {
    event.preventDefault();
    navigate({ q: searchRef.current?.value.trim() ?? '' });
  }

  const filterNames = [...selects.map((s) => s.name), 'yearFrom', 'yearTo'];
  const applied = filterNames.filter((name) => params.get(name)).length;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <form
        role="search"
        onSubmit={onSearch}
        className="relative min-w-0 flex-1 lg:w-80 lg:flex-none"
      >
        <label htmlFor="list-search" className="sr-only">
          {searchLabel}
        </label>
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-secondary"
        />
        <input
          key={q}
          id="list-search"
          ref={searchRef}
          type="search"
          maxLength={200}
          defaultValue={q}
          placeholder={searchPlaceholder}
          className="h-11 w-full rounded-md border border-line bg-surface pl-9 pr-3 text-[14px] text-ink placeholder:text-ink-secondary lg:h-10"
        />
      </form>
      <FilterSheet
        applied={applied}
        selects={selects}
        yearLabel={yearLabel}
        values={Object.fromEntries(filterNames.map((name) => [name, params.get(name) ?? '']))}
        onApply={navigate}
      />
      <div className="hidden flex-wrap items-center gap-2 lg:flex">
        {selects.map((select) => {
          const current = params.get(select.name) ?? '';
          const selected = select.options.find((option) => option.value === current);
          const text = selected?.label ?? (current ? 'Not valid' : (select.anyLabel ?? 'Any'));
          const id = `filter-${select.name}`;
          return (
            <div
              key={select.name}
              className="relative flex items-center rounded-md has-[select:focus-visible]:outline has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-2 has-[select:focus-visible]:outline-brand"
            >
              <span aria-hidden="true" className={cn(chipClasses, current && 'bg-brand-subtle')}>
                {select.label}: {text}
                <ChevronDown className="size-4" />
              </span>
              <label htmlFor={id} className="sr-only">
                {select.label}
              </label>
              <select
                id={id}
                value={current}
                onChange={(event) => navigate({ [select.name]: event.target.value })}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              >
                <option value="">{select.anyLabel ?? 'Any'}</option>
                {select.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
        {yearLabel ? (
          <YearRange
            label={yearLabel}
            from={params.get('yearFrom') ?? ''}
            to={params.get('yearTo') ?? ''}
            onApply={(yearFrom, yearTo) => navigate({ yearFrom, yearTo })}
          />
        ) : null}
        {active ? (
          <Link href={pathname} className={buttonVariants({ variant: 'link', size: 'md' })}>
            Clear filters
          </Link>
        ) : null}
      </div>
    </div>
  );
}

function yearOptions() {
  const thisYear = new Date().getUTCFullYear();
  return Array.from({ length: thisYear - FIRST_YEAR + 1 }, (_, i) => String(thisYear - i));
}

/** The same filters as a bottom sheet, applied together with "Show results". */
function FilterSheet({
  applied,
  selects,
  yearLabel,
  values,
  onApply,
}: {
  applied: number;
  selects: FilterSelectConfig[];
  yearLabel: string | undefined;
  values: Record<string, string>;
  onApply: (changes: Record<string, string>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(values);
  const backwards = Boolean(
    draft.yearFrom && draft.yearTo && Number(draft.yearFrom) > Number(draft.yearTo),
  );

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next) setDraft(values);
  }

  function apply(changes: Record<string, string>) {
    setOpen(false);
    onApply(changes);
  }

  const field = (name: string, label: string, any: string, options: FilterOption[]) => (
    <label key={name} className="flex flex-col gap-1 text-[13px] font-semibold text-ink">
      {label}
      <select
        id={`sheet-${name}`}
        value={draft[name] ?? ''}
        onChange={(event) => setDraft((value) => ({ ...value, [name]: event.target.value }))}
        className={selectClasses}
      >
        <option value="">{any}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
  const years = yearOptions().map((year) => ({ value: year, label: year }));

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger
        aria-label={applied > 0 ? `Filters, ${applied} applied` : 'Filters'}
        className="relative flex size-11 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-ink lg:hidden"
      >
        <Funnel aria-hidden="true" className="size-4" />
        {applied > 0 ? (
          <span
            aria-hidden="true"
            className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-action text-[12px] font-semibold text-white"
          >
            {applied}
          </span>
        ) : null}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/45" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-xl bg-surface shadow-[0_-8px_32px_rgba(15,15,20,0.18)] md:left-1/2 md:max-w-[520px] md:-translate-x-1/2"
        >
          <span aria-hidden="true" className="mx-auto mt-2 h-1 w-10 rounded-full bg-line" />
          <div className="flex items-center justify-between px-5 pt-1">
            <Dialog.Title className="text-[18px] font-semibold text-ink">Filters</Dialog.Title>
            <Dialog.Close
              aria-label="Close filters"
              className="-mr-2 flex size-11 items-center justify-center rounded-md hover:bg-subtle"
            >
              <X aria-hidden="true" className="size-5" />
            </Dialog.Close>
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!backwards) apply(draft);
            }}
            className="flex min-h-0 flex-col"
          >
            <div className="flex flex-col gap-3 overflow-y-auto px-5 py-3">
              {selects.map((select) =>
                field(select.name, select.label, select.anyLabel ?? 'Any', select.options),
              )}
              {yearLabel ? (
                <div className="grid grid-cols-2 gap-3">
                  {field('yearFrom', `${yearLabel} from`, 'Any', years)}
                  {field('yearTo', `${yearLabel} to`, 'Any', years)}
                </div>
              ) : null}
              {backwards ? (
                <p role="alert" className="text-[13px] leading-5 text-danger">
                  The end year is before the start year.
                </p>
              ) : null}
            </div>
            <div className="flex gap-3 border-t border-line px-5 py-4">
              <Button
                variant="outline"
                size="lg"
                className="flex-1"
                onClick={() => apply(Object.fromEntries(Object.keys(values).map((k) => [k, ''])))}
              >
                Clear
              </Button>
              <Button type="submit" size="lg" className="flex-[2]" disabled={backwards}>
                Show results
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function YearRange({
  label,
  from,
  to,
  onApply,
}: {
  label: string;
  from: string;
  to: string;
  onApply: (from: string, to: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(from);
  const [end, setEnd] = useState(to);
  const years = yearOptions();
  const backwards = start !== '' && end !== '' && Number(start) > Number(end);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setStart(from);
      setEnd(to);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (backwards) return;
    setOpen(false);
    onApply(start, end);
  }

  const select = (id: string, text: string, value: string, set: (value: string) => void) => (
    <label htmlFor={id} className="flex flex-col gap-1 text-[12px] font-medium text-ink">
      {text}
      <select
        id={id}
        value={value}
        onChange={(event) => set(event.target.value)}
        className="h-9 rounded-[10px] border border-line bg-surface px-2 text-[13px] font-normal"
      >
        <option value="">Any</option>
        {years.map((year) => (
          <option key={year} value={year}>
            {year}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger className={cn(chipClasses, (from || to) && 'bg-brand-subtle')}>
        {label}: {yearRangeLabel(from, to)}
        <ChevronDown aria-hidden="true" className="size-4" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={16}
          aria-label={`${label} range`}
          className="z-20 w-[240px] rounded-xl border border-line bg-surface p-4 shadow-[0_8px_24px_rgba(15,15,20,0.12)]"
        >
          <form onSubmit={submit} className="flex flex-col gap-3">
            {select('filter-year-from', 'From year', start, setStart)}
            {select('filter-year-to', 'To year', end, setEnd)}
            {backwards ? (
              <p role="alert" className="text-[12px] leading-4 text-danger">
                The end year is before the start year.
              </p>
            ) : null}
            <Button type="submit" size="md" disabled={backwards}>
              Apply years
            </Button>
          </form>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
