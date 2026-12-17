'use client';

import type { ReactNode } from 'react';
import { Dialog } from 'radix-ui';

/** A centred dialog: Radix handles focus trapping, Escape and returning focus to the trigger. */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-32px)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-line bg-surface p-6 shadow-[0_8px_32px_rgba(15,15,20,0.18)]">
          <Dialog.Title className="text-[18px] font-semibold leading-7 text-ink">
            {title}
          </Dialog.Title>
          <Dialog.Description className="mt-1 text-[13px] leading-5 text-ink-secondary">
            {description}
          </Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
