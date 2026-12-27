import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Page body below the top bar: 24px padding, title, optional description. */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('px-4 pb-10 pt-6 sm:px-6', className)}>{children}</div>;
}

export function PageTitle({
  title,
  badge,
  description,
  trailing,
}: {
  title: string;
  badge?: ReactNode;
  description?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.01em] text-ink">
            {title}
          </h1>
          {badge}
        </div>
        {description ? (
          <p className="mt-1 text-[14px] leading-[22px] text-ink-secondary">{description}</p>
        ) : null}
      </div>
      {trailing}
    </div>
  );
}
