import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { Lock } from '@/components/ui/icons';
import { StateCard } from '@/components/ui/state';

/** Shown to a signed-in researcher who opens an admin page (the API refuses them too). */
export function AccessDenied() {
  return (
    <StateCard
      className="mt-4"
      icon={<Lock className="size-6" />}
      title="You do not have access"
      action={
        <Link href="/overview" className={buttonVariants({ variant: 'outline' })}>
          Back to Overview
        </Link>
      }
    >
      This page is for administrators. Ask an administrator if you need it.
    </StateCard>
  );
}
