'use client';

import { useState, type FormEvent } from 'react';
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
      <div className="px-3 text-[11.5px] font-medium uppercase leading-4 tracking-[0.05em] text-ink-secondary">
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
                  'flex h-[34px] items-center gap-3 rounded-lg px-3 text-[13px] leading-5 transition-colors',
                  active ? 'bg-muted text-ink' : 'text-ink-secondary hover:bg-muted/70',
                )}
              >
                <Icon aria-hidden="true" className="size-[18px] text-ink" strokeWidth={2} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function Sidebar({
  user,
}: {
  user: { displayName: string | null; email: string; roles: Role[] };
}) {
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
    <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r border-line bg-subtle px-3 pb-[14px] pt-3">
      <div className="px-1">
        <BrandMenu />
      </div>
      <form role="search" onSubmit={submitSearch} className="mt-[13px]">
        <label htmlFor="quick-search" className="sr-only">
          Quick search publications
        </label>
        <input
          id="quick-search"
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
    </aside>
  );
}
