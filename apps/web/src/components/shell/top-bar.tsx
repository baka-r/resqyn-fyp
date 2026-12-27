import type { ReactNode } from 'react';
import Link from 'next/link';

/** The 51px bar above every page: breadcrumb or title on the left, page actions on the right. */
export function TopBar({
  title,
  parent,
  actions,
}: {
  title: string;
  /** Optional breadcrumb parent, e.g. { label: 'Discover', href: '/discover' }. */
  parent?: { label: string; href?: string };
  actions?: ReactNode;
}) {
  return (
    <header className="flex min-h-[51px] shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-2 sm:px-6 sm:py-0">
      <div className="flex items-center gap-2 text-[14px] font-semibold leading-5 text-ink">
        {parent ? (
          <>
            {parent.href ? (
              <Link href={parent.href}>{parent.label}</Link>
            ) : (
              <span>{parent.label}</span>
            )}
            <span aria-hidden="true">/</span>
          </>
        ) : null}
        <span>{title}</span>
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </header>
  );
}
