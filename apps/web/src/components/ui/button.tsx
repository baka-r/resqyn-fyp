import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium transition-colors disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-action text-white hover:bg-action-hover',
        outline: 'border border-line bg-surface text-ink hover:bg-subtle',
        ghost: 'text-ink hover:bg-muted',
        link: 'text-brand hover:underline',
        danger: 'border border-line bg-surface text-danger hover:bg-danger-bg',
      },
      size: {
        // Phones get 44px targets; wider screens the 40px controls of the design.
        sm: 'h-11 rounded-md px-3 text-[13px] font-semibold leading-none md:h-9',
        md: 'h-11 rounded-md px-4 text-[13.5px] font-semibold leading-none md:h-10',
        lg: 'h-11 rounded-md px-4 text-[14px] font-semibold leading-none',
        auto: 'text-[13px]',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  ),
);
Button.displayName = 'Button';
