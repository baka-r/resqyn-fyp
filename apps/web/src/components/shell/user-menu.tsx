'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { DropdownMenu } from 'radix-ui';
import { ChevronDown } from '@/components/ui/icons';
import { Logo } from './logo';
import { initials } from '@/lib/format';
import { request } from '@/lib/client-api';

const menuItem =
  'flex w-full cursor-default select-none items-center rounded-md px-2.5 py-2 text-left text-[13px] leading-4 text-ink outline-none data-[highlighted]:bg-muted';

function useSignOut() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function signOut() {
    setBusy(true);
    try {
      await request('/api/auth/logout', { method: 'POST' });
    } finally {
      router.replace('/sign-in');
      router.refresh();
    }
  }
  return { signOut, busy };
}

function MenuContent({ onSignOut, busy }: { onSignOut: () => void; busy: boolean }) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        align="start"
        sideOffset={6}
        className="z-50 min-w-[200px] rounded-lg border border-line bg-surface p-1 shadow-[0_8px_24px_rgba(15,15,20,0.12)]"
      >
        <DropdownMenu.Item asChild className={menuItem}>
          <Link href="/account">Account settings</Link>
        </DropdownMenu.Item>
        <DropdownMenu.Separator className="my-1 h-px bg-line" />
        <DropdownMenu.Item className={menuItem} disabled={busy} onSelect={onSignOut}>
          Sign out
        </DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  );
}

/** The "Resqyn" header of the sidebar: opens the account menu. */
export function BrandMenu() {
  const { signOut, busy } = useSignOut();
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label="Open account menu"
        className="flex items-center gap-2 rounded-md px-1 py-1 data-[state=open]:bg-muted"
      >
        <Logo size="sm" />
        <ChevronDown aria-hidden="true" className="size-4 text-ink" strokeWidth={2} />
      </DropdownMenu.Trigger>
      <MenuContent onSignOut={() => void signOut()} busy={busy} />
    </DropdownMenu.Root>
  );
}

/** Avatar, name and role at the bottom of the sidebar. */
export function UserFooter({
  name,
  email,
  role,
}: {
  name: string | null;
  email: string;
  role: string;
}) {
  const { signOut, busy } = useSignOut();
  const label = name ?? email;
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={`Account menu for ${label}`}
        className="flex w-full items-center gap-[9px] rounded-lg px-[7px] py-2 text-left data-[state=open]:bg-muted"
      >
        <span
          aria-hidden="true"
          className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-[12px] font-medium text-brand"
        >
          {initials(name ?? email)}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-semibold leading-[17px] text-ink">
            {label}
          </span>
          <span className="block text-[13px] leading-[17px] text-ink-secondary">{role}</span>
        </span>
      </DropdownMenu.Trigger>
      <MenuContent onSignOut={() => void signOut()} busy={busy} />
    </DropdownMenu.Root>
  );
}
