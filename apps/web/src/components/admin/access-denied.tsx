import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Shield } from '@/components/ui/icons';
import { cn } from '@/lib/cn';

/** Shown to a signed-in researcher who opens an admin page (the API refuses them too). */
export function AccessDenied() {
  return (
    <Card className="mt-6 flex max-w-[560px] items-start gap-3 bg-subtle p-6">
      <Shield aria-hidden="true" className="mt-[2px] size-6 shrink-0 text-ink" strokeWidth={1.75} />
      <div>
        <h2 className="text-[18px] font-semibold leading-7 text-ink">You do not have access</h2>
        <p className="mt-1 text-[13px] leading-5 text-ink-secondary">
          This page is for administrators. If you need access, ask an administrator of your Resqyn
          workspace.
        </p>
        <Link
          href="/discover"
          className={cn(buttonVariants({ variant: 'outline', size: 'md' }), 'mt-4')}
        >
          Back to Discover
        </Link>
      </div>
    </Card>
  );
}
