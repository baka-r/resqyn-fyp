import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function DetailPanel({
  kicker,
  className,
  children,
}: {
  kicker: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <aside
      aria-label={kicker}
      className={cn('rounded-xl border border-line bg-subtle p-4', className)}
    >
      <div className="text-[12px] font-medium leading-4 tracking-[0.02em] text-ink-secondary">
        {kicker}
      </div>
      {children}
    </aside>
  );
}

/** Label on the left, value on the right (publications) or in a second column (studies). */
export function DetailRows({
  rows,
  layout = 'split',
}: {
  rows: { label: string; value: ReactNode }[];
  layout?: 'split' | 'columns';
}) {
  return (
    <dl className="mt-3 flex flex-col gap-[14px]">
      {rows.map((row) => (
        <div
          key={row.label}
          className={cn(
            'text-[13px] leading-4',
            layout === 'split'
              ? 'flex items-start justify-between gap-4'
              : 'grid grid-cols-[134px_1fr] gap-2',
          )}
        >
          <dt className="shrink-0 text-ink-secondary">{row.label}</dt>
          <dd className={cn('min-w-0 break-words text-ink', layout === 'split' && 'text-right')}>
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
