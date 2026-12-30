import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Card } from './card';

/** One number with its label: icon tile, label and caption on top, the value below. */
export function StatCard({
  label,
  value,
  caption,
  icon,
  className,
}: {
  label: string;
  value: ReactNode;
  caption?: string;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn('flex min-w-0 flex-col gap-3 p-4 md:p-5', className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {icon ? (
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-md bg-brand-subtle text-brand"
          >
            {icon}
          </span>
        ) : null}
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold leading-5 text-ink">{label}</p>
          {caption ? (
            <p className="text-[12px] leading-4 text-ink-secondary max-md:hidden">{caption}</p>
          ) : null}
        </div>
      </div>
      <p className="break-words text-[24px] font-semibold leading-8 text-ink md:text-[30px] md:leading-9">
        {value}
      </p>
    </Card>
  );
}
