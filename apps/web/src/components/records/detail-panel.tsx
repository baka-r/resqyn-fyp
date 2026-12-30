import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function DetailPanel({
  kicker,
  badge,
  className,
  children,
}: {
  kicker: string;
  badge?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <aside
      aria-label={kicker}
      className={cn('min-w-0 rounded-xl border border-line bg-surface p-5', className)}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-[12px] font-semibold uppercase leading-4 tracking-[0.08em] text-ink-secondary">
          {kicker}
        </span>
        {badge}
      </div>
      {children}
    </aside>
  );
}

/** Label and value rows divided by hairlines. */
export function DetailRows({
  rows,
  compact = false,
}: {
  rows: { label: string; value: ReactNode }[];
  /** Beside a list: tighter rows with the values on the right. */
  compact?: boolean;
}) {
  return (
    <dl className="mt-3 divide-y divide-line">
      {rows.map((row) => (
        <div
          key={row.label}
          className={cn(
            'grid gap-3 text-[13.5px] leading-5',
            compact
              ? 'grid-cols-[auto_minmax(0,1fr)] py-1.5'
              : 'grid-cols-[minmax(96px,132px)_minmax(0,1fr)] py-2.5',
          )}
        >
          <dt className="text-ink-secondary">{row.label}</dt>
          <dd className={cn('min-w-0 break-words text-ink', compact && 'text-right')}>
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
