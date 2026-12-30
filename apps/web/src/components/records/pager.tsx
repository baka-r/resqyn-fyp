import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';

/** Builds a URL for the same page with some query parameters replaced. */
export function withParams(
  base: string,
  current: Record<string, string | undefined>,
  changes: Record<string, string | undefined>,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...current, ...changes })) {
    if (value) params.set(key, value);
  }
  const text = params.toString();
  return text ? `${base}?${text}` : base;
}

export function Pager({
  base,
  params,
  page,
  pageSize,
  total,
  shown,
  noun = 'records',
}: {
  base: string;
  params: Record<string, string | undefined>;
  page: number;
  pageSize: number;
  total: number;
  shown: number;
  noun?: string;
}) {
  const hasPrevious = page > 1 && total > 0;
  const hasNext = page * pageSize < total;
  const disabled = 'pointer-events-none opacity-50';
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = (page - 1) * pageSize + 1;
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
      <p role="status" className="text-[13px] leading-5 text-ink-secondary">
        {total === 0 ? (
          `No ${noun} match the active filters`
        ) : (
          <>
            <span aria-hidden="true">
              {shown > 0
                ? `Showing ${formatNumber(first)}–${formatNumber(first + shown - 1)} of ${formatNumber(total)}`
                : `${formatNumber(total)} ${noun}`}
            </span>
            {/* One sentence for screen readers: how many, of how many, on which page. */}
            <span className="sr-only">{`Showing ${formatNumber(shown)} of ${formatNumber(total)} ${noun} matching the active filters · page ${formatNumber(page)} of ${formatNumber(pages)}`}</span>
          </>
        )}
      </p>
      <nav aria-label="Pagination" className="flex gap-2">
        <Link
          href={withParams(base, params, {
            page: page > 2 ? String(Math.min(page - 1, pages)) : undefined,
            selected: undefined,
          })}
          aria-disabled={!hasPrevious}
          tabIndex={hasPrevious ? undefined : -1}
          className={cn(
            buttonVariants({ variant: 'outline', size: 'sm' }),
            !hasPrevious && disabled,
          )}
        >
          Previous
        </Link>
        <Link
          href={withParams(base, params, { page: String(page + 1), selected: undefined })}
          aria-disabled={!hasNext}
          tabIndex={hasNext ? undefined : -1}
          className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), !hasNext && disabled)}
        >
          Next
        </Link>
      </nav>
    </div>
  );
}
