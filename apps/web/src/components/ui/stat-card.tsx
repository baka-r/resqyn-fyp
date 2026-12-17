import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Card } from './card';
import { Sparkline } from './sparkline';

export function StatCard({
  label,
  value,
  caption,
  trend,
  className,
}: {
  label: string;
  value: ReactNode;
  caption: string;
  trend?: number[] | undefined;
  className?: string;
}) {
  return (
    <Card className={cn('flex flex-col px-4 pb-4 pt-[15px]', className)}>
      <div className="text-[13px] leading-5 text-ink-secondary">{label}</div>
      <div className="mt-1 text-[28px] font-semibold leading-[34px] text-ink">{value}</div>
      <div className="mt-[7px] text-[13px] leading-5 text-ink-secondary">{caption}</div>
      {trend ? (
        <div className="mt-[6px]">
          <Sparkline values={trend} label={`${label} trend`} />
        </div>
      ) : null}
    </Card>
  );
}
