import * as React from 'react';
import { cn } from '@/lib/cn';

export const Checkbox = React.forwardRef<
  HTMLInputElement,
  Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    type="checkbox"
    className={cn(
      'size-4 shrink-0 cursor-pointer appearance-none rounded-[4px] border border-line-strong bg-surface bg-center bg-no-repeat checked:border-brand checked:bg-brand checked:bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 16 16%27%3E%3Cpath d=%27M4 8.5l2.5 2.5L12 5.5%27 fill=%27none%27 stroke=%27white%27 stroke-width=%271.8%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27/%3E%3C/svg%3E")] aria-[invalid=true]:border-danger',
      className,
    )}
    {...props}
  />
));
Checkbox.displayName = 'Checkbox';
