'use client';

import { useSyncExternalStore } from 'react';
import { WifiOff } from '@/components/ui/icons';

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

/** Says when the browser has lost its connection. The page stays as it is, so nothing is lost. */
export function OfflineBanner() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  return (
    <div role="status" aria-live="polite">
      {online ? null : (
        <p className="flex items-center gap-3 border-b border-line bg-warning-bg px-5 py-3 text-[13.5px] text-warning md:px-8">
          <WifiOff aria-hidden="true" className="size-5 shrink-0" />
          <span>
            <span className="font-semibold">You are offline.</span> Reconnect to load records.
            Nothing you typed is lost.
          </span>
        </p>
      )}
    </div>
  );
}
