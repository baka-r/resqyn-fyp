import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** A bordered message block: empty results, unavailable records and notices. */
export function StatusNote({
  title,
  children,
  tone = 'neutral',
  className,
}: {
  title: string;
  children?: ReactNode;
  tone?: 'neutral' | 'info' | 'warning';
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        'rounded-xl border border-line p-4 text-[13.5px] leading-5',
        tone === 'neutral' && 'bg-subtle text-ink-secondary',
        tone === 'info' && 'bg-info-bg text-info',
        tone === 'warning' && 'bg-warning-bg text-ink',
        className,
      )}
    >
      <p className="text-[14px] font-semibold text-ink">{title}</p>
      {children ? <div className="mt-1">{children}</div> : null}
    </div>
  );
}
