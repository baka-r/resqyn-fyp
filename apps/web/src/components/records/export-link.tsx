import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';

/** "Export list" button: a plain download link to the CSV route handler (not a page navigation). */
export function ExportLink({ href, label = 'Export list' }: { href: string; label?: string }) {
  return (
    <a href={href} download className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
      {label}
    </a>
  );
}
