'use client';

import { useRef, type FormEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ChevronDown } from '@/components/ui/icons';
import { cn } from '@/lib/cn';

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

/**
 * Search box plus filter chips for list pages. State lives in the URL (?q=&phase=&page=), so a
 * filtered view can be shared and the server renders it. A chip is a native <select> under a
 * styled label, which keeps keyboard and screen-reader behaviour for free.
 */
export function ListFilters({
  searchLabel,
  searchPlaceholder,
  selects,
  searchWidthClass = 'w-80',
}: {
  searchLabel: string;
  searchPlaceholder: string;
  selects: FilterSelectConfig[];
  searchWidthClass?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const searchRef = useRef<HTMLInputElement>(null);

  function navigate(changes: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.delete('page');
    next.delete('selected');
    const text = next.toString();
    router.push(text ? `${pathname}?${text}` : pathname);
  }

  function onSearch(event: FormEvent) {
    event.preventDefault();
    navigate({ q: searchRef.current?.value.trim() ?? '' });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <form role="search" onSubmit={onSearch} className={searchWidthClass}>
        <label htmlFor="list-search" className="sr-only">
          {searchLabel}
        </label>
        <input
          id="list-search"
          ref={searchRef}
          type="search"
          defaultValue={params.get('q') ?? ''}
          placeholder={searchPlaceholder}
          className="h-9 w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink placeholder:text-ink-secondary"
        />
      </form>
      {selects.map((select) => {
        const current = params.get(select.name) ?? '';
        const selected = select.options.find((option) => option.value === current);
        const text = selected?.label ?? select.anyLabel ?? 'Any';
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
                'flex items-center whitespace-nowrap border border-line bg-surface px-3 font-medium leading-none text-ink',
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
    </div>
  );
}
