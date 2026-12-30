import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Card } from './card';

/** A centred message card for empty, error, access and unavailable states. */
export function StateCard({
  icon,
  title,
  headingLevel = 2,
  children,
  action,
  tone = 'neutral',
  role,
  className,
}: {
  icon: ReactNode;
  title: string;
  headingLevel?: 1 | 2;
  children?: ReactNode;
  action?: ReactNode;
  tone?: 'neutral' | 'info' | 'warning' | 'danger';
  role?: 'status' | 'alert';
  className?: string;
}) {
  const Heading = headingLevel === 1 ? 'h1' : 'h2';
  return (
    <Card
      role={role}
      className={cn('flex flex-col items-center px-6 py-10 text-center', className)}
    >
      <span
        aria-hidden="true"
        className={cn(
          'flex size-12 items-center justify-center rounded-lg',
          tone === 'neutral' && 'bg-brand-subtle text-brand',
          tone === 'info' && 'bg-info-bg text-info',
          tone === 'warning' && 'bg-warning-bg text-warning',
          tone === 'danger' && 'bg-danger-bg text-danger',
        )}
      >
        {icon}
      </span>
      <Heading className="mt-4 text-[16px] font-semibold leading-6 text-ink">{title}</Heading>
      {children ? (
        <div className="mt-1 max-w-[420px] text-[13.5px] leading-5 text-ink-secondary">
          {children}
        </div>
      ) : null}
      {action ? <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </Card>
  );
}
