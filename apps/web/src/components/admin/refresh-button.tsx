'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { RefreshCw } from '@/components/ui/icons';

/** Reloads the server data of the page; `icon` is the phone app bar form. */
export function RefreshButton({
  label = 'Refresh',
  icon = false,
}: {
  label?: string;
  icon?: boolean;
}) {
  const router = useRouter();
  if (icon) {
    return (
      <button
        type="button"
        aria-label={label}
        onClick={() => router.refresh()}
        className="flex size-11 shrink-0 items-center justify-center rounded-md text-nav-text hover:bg-white/5"
      >
        <RefreshCw aria-hidden="true" className="size-5" />
      </button>
    );
  }
  return (
    <Button variant="outline" onClick={() => router.refresh()}>
      <RefreshCw aria-hidden="true" className="size-4" />
      {label}
    </Button>
  );
}
