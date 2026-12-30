'use client';

import { Search } from '@/components/ui/icons';
import { openCommandPalette } from './command-palette';

/** The top bar's search control: a field-like button on wide screens, an icon otherwise. */
export function SearchButton() {
  return (
    <button
      type="button"
      onClick={openCommandPalette}
      aria-keyshortcuts="Control+K Meta+K"
      className="flex size-10 shrink-0 items-center justify-center rounded-md text-ink-secondary hover:bg-subtle lg:w-[340px] lg:justify-start lg:gap-2.5 lg:border lg:border-line lg:bg-subtle lg:px-3 lg:hover:bg-muted/60"
    >
      <Search aria-hidden="true" className="size-[18px]" />
      <span className="text-[13.5px] max-lg:sr-only">Search diseases, papers, studies</span>
      <kbd className="ml-auto hidden rounded-sm border border-line bg-surface px-1.5 font-sans text-[12px] leading-5 lg:block">
        Ctrl K
      </kbd>
    </button>
  );
}

export function MobileSearchButton() {
  return (
    <button
      type="button"
      onClick={openCommandPalette}
      aria-label="Search"
      className="flex size-11 shrink-0 items-center justify-center rounded-md text-nav-text hover:bg-white/5"
    >
      <Search aria-hidden="true" className="size-5" />
    </button>
  );
}
