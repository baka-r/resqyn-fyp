'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { DropdownMenu } from 'radix-ui';
import { ChevronDown, LogOut, User } from '@/components/ui/icons';
import { initials } from '@/lib/format';
import { request } from '@/lib/client-api';
import { cn } from '@/lib/cn';

const menuItem =
  'flex min-h-10 w-full cursor-default select-none items-center gap-2.5 rounded-md px-3 text-left text-[13.5px] outline-none data-[highlighted]:bg-muted';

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

export interface NavUser {
  displayName: string | null;
  email: string;
  isAdmin: boolean;
}

/** The person at the bottom of the navigation; opens account settings and sign out. */
export function UserMenu({ user, compact = false }: { user: NavUser; compact?: boolean }) {
  const { signOut, busy } = useSignOut();
  const name = user.displayName ?? user.email;
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className={cn(
          'flex items-center gap-3 rounded-md text-left hover:bg-white/5 data-[state=open]:bg-nav-raised',
          compact ? 'size-11 justify-center' : 'w-full px-2 py-2',
        )}
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-clay text-[13px] font-semibold text-ink">
          {initials(name)}
        </span>
        {compact ? null : (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13.5px] font-semibold leading-5 text-white">
                {name}
              </span>
              <span className="block text-[12px] leading-4 text-nav-muted">
                {user.isAdmin ? 'Administrator' : 'Researcher'}
              </span>
            </span>
            <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-nav-muted" />
          </>
        )}
        {/* After the visible text, so the name starts with what is on screen. */}
        <span className="sr-only">Open account menu</span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side={compact ? 'right' : 'top'}
          align={compact ? 'end' : 'start'}
          sideOffset={8}
          collisionPadding={8}
          className="z-[60] min-w-[220px] rounded-xl border border-line bg-surface p-1.5 text-ink shadow-[0_12px_32px_rgba(15,15,20,0.18)]"
        >
          <DropdownMenu.Item asChild className={menuItem}>
            <Link href="/account">
              <User aria-hidden="true" className="size-4" />
              Account settings
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <DropdownMenu.Item
            className={cn(menuItem, 'text-danger')}
            disabled={busy}
            onSelect={() => void signOut()}
          >
            <LogOut aria-hidden="true" className="size-4" />
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
