import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, ChevronRight } from '@/components/ui/icons';
import { Logo } from './logo';
import { MobileSearchButton, SearchButton } from './search-button';

/**
 * The bar above every page: breadcrumbs and search. On phones it is the dark app bar with the page
 * name, and a back arrow on pages reached from a list.
 */
export function TopBar({
  title,
  parent,
  back,
  mobileAction,
}: {
  title: string;
  /** Optional breadcrumb parent, e.g. { label: 'Discover', href: '/discover' }. */
  parent?: { label: string; href?: string } | undefined;
  /** Phones: show a back arrow to this address instead of the logo mark. */
  back?: string | undefined;
  /** Phones: one extra icon control, such as Export. */
  mobileAction?: ReactNode;
}) {
  return (
    <header className="shrink-0">
      <div className="on-dark sticky top-0 flex h-[60px] items-center gap-1 bg-nav pl-2 pr-2 md:hidden">
        {back ? (
          <Link
            href={back}
            aria-label="Back"
            className="flex size-11 shrink-0 items-center justify-center rounded-md text-white hover:bg-white/5"
          >
            <ArrowLeft aria-hidden="true" className="size-5" />
          </Link>
        ) : (
          <span className="flex size-11 shrink-0 items-center justify-center">
            <Logo size="sm" light wordmark={false} />
          </span>
        )}
        <span className="min-w-0 flex-1 truncate text-[16px] font-semibold text-white">
          {title}
        </span>
        {mobileAction}
        <MobileSearchButton />
      </div>
      <div className="hidden h-16 items-center justify-between gap-4 border-b border-line bg-surface px-8 md:flex">
        <nav aria-label="Breadcrumb" className="min-w-0">
          <ol className="flex items-center gap-2 text-[13.5px] font-semibold text-ink">
            {parent ? (
              <li className="flex shrink-0 items-center gap-2 text-ink-secondary">
                {parent.href ? (
                  <Link href={parent.href} className="hover:text-ink hover:underline">
                    {parent.label}
                  </Link>
                ) : (
                  <span>{parent.label}</span>
                )}
                <ChevronRight aria-hidden="true" className="size-4" />
              </li>
            ) : null}
            <li aria-current="page" className="truncate">
              {title}
            </li>
          </ol>
        </nav>
        <SearchButton />
      </div>
    </header>
  );
}
