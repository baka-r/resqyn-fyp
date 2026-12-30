import Link from 'next/link';
import { ExternalLink } from '@/components/ui/icons';
import { cn } from '@/lib/cn';

/** Identifier chip of a sample source record (PMID or NCT number). Links to the record list. */
export function SourceChip({
  label,
  kind,
  className,
}: {
  label: string;
  kind: 'publication' | 'study';
  className?: string;
}) {
  return (
    <Link
      href={kind === 'publication' ? '/publications' : '/studies'}
      aria-label={`${label}, sample ${kind}. Open ${kind === 'publication' ? 'publications' : 'studies'}.`}
      className={cn(
        'inline-flex min-h-7 items-center gap-1.5 rounded-md bg-muted px-2 text-[12px] font-semibold leading-none text-ink hover:bg-line',
        className,
      )}
    >
      {label}
      <ExternalLink aria-hidden="true" className="size-3" strokeWidth={3} />
    </Link>
  );
}
