'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';

/** Reloads the server data of the page. */
export function RefreshButton({ label = 'Refresh' }: { label?: string }) {
  const router = useRouter();
  return (
    <Button variant="outline" size="lg" onClick={() => router.refresh()}>
      {label}
    </Button>
  );
}
