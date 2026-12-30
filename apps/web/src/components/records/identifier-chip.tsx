import { ExternalLink } from '@/components/ui/icons';
import { cn } from '@/lib/cn';

/** A "PMID 12345" style chip with an external-link icon when the identifier has a public URL. */
export function IdentifierChip({
  label,
  value,
  url,
  className,
}: {
  label: string;
  value: string;
  url: string | null;
  className?: string;
}) {
  const classes = cn(
    'inline-flex max-w-full items-center gap-1.5 rounded-md bg-muted px-2.5 py-[5px] text-[12.5px] min-h-7 font-medium leading-4 text-ink',
    className,
  );
  const text = <span className="truncate">{label ? `${label} ${value}` : value}</span>;
  if (!url) return <span className={classes}>{text}</span>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(classes, 'hover:bg-line')}
      aria-label={`${label ? `${label} ` : ''}${value} (opens in a new tab)`}
    >
      {text}
      <ExternalLink aria-hidden="true" className="size-3 shrink-0" strokeWidth={2.4} />
    </a>
  );
}
