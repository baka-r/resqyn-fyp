import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Page body below the top bar. */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('px-5 pb-8 pt-5 md:px-6 md:pt-7 lg:px-8', className)}>{children}</div>;
}

/** Title, optional description and the page's actions. */
export function PageHeader({
  title,
  badge,
  description,
  actions,
  mobileHeading = true,
}: {
  title: ReactNode;
  badge?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** false on phones where the top bar already names the page: the h1 stays for screen readers. */
  mobileHeading?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 max-w-[760px]">
        <div
          className={cn('flex flex-wrap items-center gap-3', !mobileHeading && 'max-md:sr-only')}
        >
          <h1 className="text-[22px] font-semibold leading-8 tracking-[-0.01em] text-ink md:text-[28px] md:leading-9">
            {title}
          </h1>
          {badge}
        </div>
        {description ? (
          <p className="mt-1 text-[14px] leading-[22px] text-ink-secondary">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2 max-md:grow">{actions}</div>
      ) : null}
    </div>
  );
}
