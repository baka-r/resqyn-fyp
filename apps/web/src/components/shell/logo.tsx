import { cn } from '@/lib/cn';

/** The Resqyn mark: a narrow teal pill with an "R", as drawn in Figma, and the wordmark. */
export function Logo({ size = 'md', className }: { size?: 'sm' | 'md'; className?: string }) {
  const large = size === 'md';
  return (
    <span className={cn('inline-flex items-center', large ? 'gap-2' : 'gap-[6px]', className)}>
      <span
        aria-hidden="true"
        className={cn(
          'flex items-center justify-center overflow-hidden bg-brand font-semibold text-white',
          large
            ? 'h-7 w-[10px] rounded-[5px] text-[13px]'
            : 'h-6 w-[10px] rounded-[5px] text-[12px]',
        )}
      >
        R
      </span>
      <span
        className={cn(
          'font-semibold text-ink',
          large ? 'text-[19px] leading-7' : 'text-[15px] leading-6',
        )}
      >
        Resqyn
      </span>
    </span>
  );
}
