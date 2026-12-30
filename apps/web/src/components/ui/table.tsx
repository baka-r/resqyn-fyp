import * as React from 'react';
import { cn } from '@/lib/cn';

/** Bordered, rounded table shell with the grey header row used across the Figma screens. */
export function TableShell({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('overflow-x-auto rounded-xl border border-line bg-surface', className)}
      {...props}
    />
  );
}

export function Table({ className, ...props }: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <table className={cn('w-full border-collapse text-left text-[13px]', className)} {...props} />
  );
}

export function Th({ className, ...props }: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      scope="col"
      className={cn(
        'h-11 bg-subtle px-3 lg:first:pl-5 text-left text-[12px] font-semibold uppercase leading-4 tracking-[0.06em] text-ink-secondary',
        className,
      )}
      {...props}
    />
  );
}

export function Tr({ className, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn('border-t border-line first:border-t-0', className)} {...props} />;
}

export function Td({ className, ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td
      className={cn('px-3 py-2.5 align-middle text-[13px] leading-5 lg:first:pl-5', className)}
      {...props}
    />
  );
}
