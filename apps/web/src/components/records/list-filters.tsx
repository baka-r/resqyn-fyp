'use client';

import { useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Popover } from 'radix-ui';
import { Button, buttonVariants } from '@/components/ui/button';
import { ChevronDown } from '@/components/ui/icons';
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
  /** Show the chevron as its own box next to the chip (as drawn for the Studies filters). */
  separateChevron?: boolean;
}

const FIRST_YEAR = 1950;

const chipClasses =
  'flex items-center whitespace-nowrap border border-line bg-surface px-3 font-medium leading-none text-ink';

/**
 * Search box plus filter chips for list pages. State lives in the URL (?q=&phase=&page=), so a
 * filtered view can be shared and the server renders it. A chip is a native <select> under a
 * styled label, which keeps keyboard and screen-reader behaviour for free.
 */
export function ListFilters({
  searchLabel,
  searchPlaceholder,
  selects,
  yearLabel,
  searchWidthClass = 'w-80',
}: {
  searchLabel: string;
  searchPlaceholder: string;
  selects: FilterSelectConfig[];
  /** Shows a "from year - to year" chip with this label. */
  yearLabel?: string;
  searchWidthClass?: string;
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

  return (
    <div className="flex flex-wrap items-center gap-2">
      <form role="search" onSubmit={onSearch} className={cn('max-w-full', searchWidthClass)}>
        <label htmlFor="list-search" className="sr-only">
          {searchLabel}
        </label>
        <input
          key={q}
          id="list-search"
          ref={searchRef}
          type="search"
          maxLength={200}
          defaultValue={q}
          placeholder={searchPlaceholder}
          className="h-9 w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink placeholder:text-ink-secondary"
        />
      </form>
      {selects.map((select) => {
        const current = params.get(select.name) ?? '';
        const selected = select.options.find((option) => option.value === current);
        const text = selected?.label ?? (current ? 'Not valid' : (select.anyLabel ?? 'Any'));
        const id = `filter-${select.name}`;
        return (
          <div
            key={select.name}
            className={cn(
              'relative flex items-center',
              select.separateChevron ? 'mr-1' : '',
              'has-[select:focus-visible]:outline has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-2 has-[select:focus-visible]:outline-brand rounded-lg',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                chipClasses,
                select.separateChevron
                  ? 'h-[34px] rounded-[10px] text-[13px]'
                  : 'h-[26px] rounded-lg text-[12.5px]',
              )}
            >
              {select.label}: {text}
              {select.separateChevron ? null : (
                <ChevronDown className="ml-1.5 size-3.5" strokeWidth={2.2} />
              )}
            </span>
            {select.separateChevron ? (
              <ChevronDown aria-hidden="true" className="ml-1.5 size-[18px]" strokeWidth={2.8} />
            ) : null}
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
        <Link href={pathname} className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
          Clear filters
        </Link>
      ) : null}
    </div>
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
  const thisYear = new Date().getUTCFullYear();
  const years = Array.from({ length: thisYear - FIRST_YEAR + 1 }, (_, i) => String(thisYear - i));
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
      <Popover.Trigger className={cn(chipClasses, 'h-[26px] rounded-lg text-[12.5px]')}>
        {label}: {yearRangeLabel(from, to)}
        <ChevronDown aria-hidden="true" className="ml-1.5 size-3.5" strokeWidth={2.2} />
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
