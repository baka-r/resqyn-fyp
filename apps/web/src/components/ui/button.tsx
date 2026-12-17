import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium transition-colors disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-action text-white hover:bg-[#26262e]',
        outline: 'border border-line bg-surface text-ink hover:bg-subtle',
        ghost: 'text-ink hover:bg-muted',
        link: 'text-brand hover:underline',
        danger: 'border border-line bg-surface text-danger hover:bg-danger-bg',
      },
      size: {
        sm: 'h-[26px] rounded-md px-3 text-[12.5px] leading-none',
        md: 'h-[34px] rounded-lg px-4 text-[13px] leading-none',
        lg: 'h-[32px] rounded-[10px] px-4 text-[13px] leading-none',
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
