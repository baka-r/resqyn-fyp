'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

const INTERVAL_MS = 5_000;

/** Reloads the server data while something on the page is still in progress. */
export function AutoRefresh({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => router.refresh(), INTERVAL_MS);
    return () => clearInterval(timer);
  }, [active, router]);
  return active ? (
    <p role="status" className="mt-3 text-[12px] leading-[18px] text-ink-secondary">
      A run is in progress. This list updates every few seconds.
    </p>
  ) : null;
}
