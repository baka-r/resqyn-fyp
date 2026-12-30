import { buttonVariants } from '@/components/ui/button';
import { Download } from '@/components/ui/icons';

/** "Export list" button: a plain download link to the CSV route handler (not a page navigation). */
export function ExportLink({ href, label = 'Export list' }: { href: string; label?: string }) {
  return (
    <a href={href} download className={buttonVariants({ variant: 'outline' })}>
      <Download aria-hidden="true" className="size-4" />
      {label}
    </a>
  );
}

/** The same download as an icon in the phone app bar. */
export function MobileExportLink({
  href,
  label = 'Export list',
}: {
  href: string;
  label?: string;
}) {
  return (
    <a
      href={href}
      download
      aria-label={label}
      className="flex size-11 shrink-0 items-center justify-center rounded-md text-nav-text hover:bg-white/5"
    >
      <Download aria-hidden="true" className="size-5" />
    </a>
  );
}
