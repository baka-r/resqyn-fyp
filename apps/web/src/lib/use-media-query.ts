'use client';

import { useCallback, useSyncExternalStore } from 'react';

/** Whether a CSS media query matches. `fallback` is used on the server and the first render. */
export function useMediaQuery(media: string, fallback: boolean): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(media);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [media],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(media).matches,
    () => fallback,
  );
}
