import Link from 'next/link';
import { withParams } from '@/components/records/pager';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';

/** Previous / Next for the admin lists. Renders nothing when everything fits on one page. */
export function PageLinks({
  label,
  base,
  params,
  page,
  pageSize,
  total,
}: {
  label: string;
  base: string;
  params: Record<string, string | undefined>;
  page: number;
  pageSize: number;
  total: number;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages === 1 && page === 1) return null;
  const link = (text: string, target: number, enabled: boolean) => (
    <Link
      href={withParams(base, params, { page: target > 1 ? String(target) : undefined })}
      aria-disabled={!enabled}
      tabIndex={enabled ? undefined : -1}
      className={cn(
        buttonVariants({ variant: 'outline', size: 'sm' }),
        !enabled && 'pointer-events-none opacity-50',
      )}
    >
      {text}
    </Link>
  );
  return (
    <nav aria-label={label} className="mt-3 flex items-center justify-end gap-2">
      <span className="mr-2 text-[12px] text-ink-secondary">
        Page {page} of {pages}
      </span>
      {link('Previous', Math.min(page - 1, pages), page > 1)}
      {link('Next', page + 1, page < pages)}
    </nav>
  );
}
