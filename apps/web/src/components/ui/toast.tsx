'use client';

import type { ReactNode } from 'react';
import { X } from './icons';

/**
 * A short confirmation above the page's bottom edge. The status region is always present so screen
 * readers announce what appears in it. It stays until dismissed: nothing disappears unread.
 */
export function Toast({
  message,
  action,
  onDismiss,
}: {
  message: ReactNode;
  action?: ReactNode;
  onDismiss: () => void;
}) {
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-3 bottom-[84px] z-40 flex justify-center md:bottom-6"
    >
      {message ? (
        <div className="on-dark pointer-events-auto flex min-h-12 max-w-[560px] items-center gap-3 rounded-lg bg-nav py-1 pl-4 pr-1 text-[13.5px] leading-5 text-white shadow-[0_12px_32px_rgba(15,15,20,0.28)]">
          <span className="min-w-0 flex-1 py-2">{message}</span>
          {action}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close"
            className="flex size-10 shrink-0 items-center justify-center rounded-md hover:bg-white/10"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
