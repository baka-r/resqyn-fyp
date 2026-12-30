import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

export const badgeVariants = cva(
  'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-[3px] text-[12px] font-semibold leading-[16px]',
  {
    variants: {
      tone: {
        success: 'bg-success-bg text-success',
        info: 'bg-info-bg text-info',
        warning: 'bg-warning-bg text-warning',
        danger: 'bg-danger-bg text-danger',
        neutral: 'bg-muted text-ink-secondary',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
);

export function Badge({
  className,
  tone,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
