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
      'size-4 shrink-0 cursor-pointer appearance-none rounded-[4px] border border-line-strong bg-surface bg-center bg-no-repeat checked:border-brand checked:bg-brand aria-[invalid=true]:border-danger',
      // The tick. A class name cannot hold spaces, so the SVG writes them as %20.
      'checked:bg-[url("data:image/svg+xml,%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27%20viewBox=%270%200%2016%2016%27%3E%3Cpath%20d=%27M4%208.5l2.5%202.5L12%205.5%27%20fill=%27none%27%20stroke=%27white%27%20stroke-width=%271.8%27%20stroke-linecap=%27round%27%20stroke-linejoin=%27round%27/%3E%3C/svg%3E")]',
      className,
    )}
    {...props}
  />
));
Checkbox.displayName = 'Checkbox';
