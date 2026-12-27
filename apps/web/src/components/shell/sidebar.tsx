'use client';

import { useState, type FormEvent } from 'react';
import { Dialog } from 'radix-ui';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { Role } from '@resqyn/shared';
import {
  Bookmark,
  ChartColumn,
  Database,
  FileText,
  FlaskConical,
  House,
  Layers,
  Menu,
  Shield,
  Sparkle,
  User,
} from '@/components/ui/icons';
import { cn } from '@/lib/cn';
import { BrandMenu, UserFooter } from './user-menu';

interface NavItem {
  href: string;
  label: string;
  icon: typeof House;
  /** Pages under this prefix also highlight the item (e.g. a disease profile under Discover). */
  match?: string;
}

const RESEARCH: NavItem[] = [
  { href: '/discover', label: 'Discover', icon: House },
  { href: '/publications', label: 'Publications', icon: FileText },
  { href: '/studies', label: 'Studies', icon: FlaskConical },
  { href: '/dashboard', label: 'Dashboard', icon: ChartColumn },
  { href: '/ask', label: 'Ask Resqyn', icon: Sparkle },
];
const WORKSPACE: NavItem[] = [
  { href: '/workspace', label: 'Saved records', icon: Bookmark },
  { href: '/account', label: 'Account', icon: User },
];
const ADMIN: NavItem[] = [
  { href: '/admin/ingestion-runs', label: 'Ingestion runs', icon: Database },
  { href: '/admin/link-review', label: 'Link review', icon: Shield },
  { href: '/admin/datasets', label: 'Datasets', icon: Layers },
];

function NavGroup({
  title,
  items,
  pathname,
}: {
  title: string;
  items: NavItem[];
  pathname: string;
}) {
  return (
    <div>
      <div className="text-[11.5px] font-medium uppercase leading-4 tracking-[0.05em] text-ink-secondary">
        {title}
      </div>
      <ul className="mt-[2px] flex flex-col gap-1">
        {items.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-[34px] items-center gap-2 rounded-[8px] px-3 text-[13px] leading-5 transition-colors',
                  active ? 'bg-muted text-ink' : 'text-ink-secondary hover:bg-muted/70',
                )}
              >
                <Icon aria-hidden="true" className="size-4 text-ink" strokeWidth={2} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

interface SidebarUser {
  displayName: string | null;
  email: string;
  roles: Role[];
}

/** The navigation column. Below 1024px it moves into a drawer opened from a menu button. */
export function Sidebar({ user }: { user: SidebarUser }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [openedOn, setOpenedOn] = useState(pathname);
  // Following a link closes the drawer.
  if (pathname !== openedOn) {
    setOpenedOn(pathname);
    setOpen(false);
  }
  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-subtle px-3 pb-[14px] pt-3 lg:flex">
        <SidebarBody user={user} searchId="quick-search" />
      </aside>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger
          aria-label="Open navigation"
          className="fixed bottom-4 right-4 z-30 flex size-11 items-center justify-center rounded-full bg-action text-white shadow-[0_8px_24px_rgba(15,15,20,0.2)] lg:hidden"
        >
          <Menu aria-hidden="true" className="size-5" strokeWidth={2} />
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/40 lg:hidden" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-line bg-subtle px-3 pb-[14px] pt-3 lg:hidden"
          >
            <Dialog.Title className="sr-only">Navigation</Dialog.Title>
            <SidebarBody user={user} searchId="quick-search-drawer" />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

function SidebarBody({ user, searchId }: { user: SidebarUser; searchId: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const isAdmin = user.roles.includes('admin');

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    const text = search.trim();
    if (text) router.push(`/publications?q=${encodeURIComponent(text)}`);
  }

  return (
    <>
      <div className="px-1">
        <BrandMenu />
      </div>
      <form role="search" onSubmit={submitSearch} className="mt-[13px]">
        <label htmlFor={searchId} className="sr-only">
          Quick search publications
        </label>
        <input
          id={searchId}
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Quick search"
          className="h-[34px] w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink placeholder:text-ink-secondary"
        />
      </form>
      <nav aria-label="Main" className="mt-[20px] flex flex-1 flex-col gap-5 overflow-y-auto">
        <NavGroup title="Research" items={RESEARCH} pathname={pathname} />
        <NavGroup title="My workspace" items={WORKSPACE} pathname={pathname} />
        {isAdmin ? <NavGroup title="Admin" items={ADMIN} pathname={pathname} /> : null}
      </nav>
      <UserFooter
        name={user.displayName}
        email={user.email}
        role={isAdmin ? 'Administrator' : 'Researcher'}
      />
    </>
  );
}
