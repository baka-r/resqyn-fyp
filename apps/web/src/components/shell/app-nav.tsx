'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Dialog, Popover } from 'radix-ui';
import {
  Bookmark,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  FileText,
  House,
  Layers,
  Menu,
  Search,
  Shield,
  Sparkle,
  User,
  X,
} from '@/components/ui/icons';
import { cn } from '@/lib/cn';
import { openCommandPalette } from './command-palette';
import { Logo } from './logo';
import {
  badgeText,
  entryBadge,
  isActive,
  isEntryActive,
  navFor,
  SIDEBAR_COOKIE,
  type NavBadge,
  type NavCounts,
  type NavEntry,
  type NavIcon,
  type SidebarPreference,
} from './nav';
import { UserMenu, type NavUser } from './user-menu';

const ICONS: Record<NavIcon, typeof House> = {
  home: House,
  spark: Sparkle,
  bookmark: Bookmark,
  user: User,
  layers: Layers,
  chart: ChartColumn,
  shield: Shield,
};

const BADGE_WORDS: Record<NavBadge, string> = {
  saved: 'saved',
  pendingLinks: 'waiting for review',
};

function CountBadge({ counts, badge }: { counts: NavCounts; badge: NavBadge | undefined }) {
  const text = badgeText(counts, badge);
  if (!text || !badge) return null;
  return (
    <>
      <span
        aria-hidden="true"
        className="ml-auto rounded-full bg-black/30 px-2 text-[12px] font-semibold leading-5 text-nav-text"
      >
        {text}
      </span>
      <span className="sr-only">
        , {counts[badge]} {BADGE_WORDS[badge]}
      </span>
    </>
  );
}

/** `touch` keeps 44px targets in the phone drawer; the sidebar is tighter, as designed. */
const itemClasses = (active: boolean, touch: boolean) =>
  cn(
    'relative flex w-full items-center gap-3 rounded-md px-3 text-left text-[13.5px] font-semibold transition-colors',
    touch ? 'min-h-11' : 'min-h-9',
    active
      ? 'bg-nav-raised text-white before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-clay'
      : 'text-nav-text hover:bg-white/5 hover:text-white',
  );

/** The grouped list shared by the wide sidebar and the phone drawer. */
function NavList({
  isAdmin,
  counts,
  idPrefix,
  onNavigate,
}: {
  isAdmin: boolean;
  counts: NavCounts;
  /** The list is rendered twice (sidebar and drawer): keeps their element ids apart. */
  idPrefix: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const touch = idPrefix === 'drawer';
  // Groups the user opened or closed by hand; otherwise the group with the current page is open.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});

  return (
    <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
      {navFor(isAdmin).map((section) => (
        <div key={section.title}>
          <p className="px-3 pb-1.5 pt-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-nav-muted">
            {section.title}
          </p>
          <ul className="flex flex-col gap-0.5">
            {section.entries.map((entry) => {
              const Icon = ICONS[entry.icon];
              if (entry.href) {
                const active = isActive(pathname, entry.href);
                return (
                  <li key={entry.id}>
                    <Link
                      href={entry.href}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={itemClasses(active, touch)}
                    >
                      <Icon aria-hidden="true" className="size-[18px] shrink-0" />
                      {entry.label}
                      <CountBadge counts={counts} badge={entry.badge} />
                    </Link>
                  </li>
                );
              }
              const current = isEntryActive(pathname, entry);
              const open = toggled[entry.id] ?? current;
              const groupId = `${idPrefix}-${entry.id}`;
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={groupId}
                    onClick={() => setToggled((value) => ({ ...value, [entry.id]: !open }))}
                    className={cn(itemClasses(false, touch), current && 'text-white')}
                  >
                    <Icon aria-hidden="true" className="size-[18px] shrink-0" />
                    {entry.label}
                    {open ? null : <CountBadge counts={counts} badge={entryBadge(entry)} />}
                    <ChevronRight
                      aria-hidden="true"
                      className={cn(
                        'size-4 shrink-0 text-nav-muted transition-transform',
                        (open || !badgeText(counts, entryBadge(entry))) && 'ml-auto',
                        open && 'rotate-90',
                      )}
                    />
                  </button>
                  <ul
                    id={groupId}
                    hidden={!open}
                    className={cn(
                      'ml-[21px] mt-1 border-l border-nav-line pl-3',
                      open && 'flex flex-col gap-1',
                    )}
                  >
                    {(entry.children ?? []).map((child) => {
                      const active = isActive(pathname, child.href);
                      return (
                        <li key={child.href}>
                          <Link
                            href={child.href}
                            onClick={onNavigate}
                            aria-current={active ? 'page' : undefined}
                            className={itemClasses(active, touch)}
                          >
                            {child.label}
                            <CountBadge counts={counts} badge={child.badge} />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

const railButton = (active: boolean) =>
  cn(
    'relative flex size-11 items-center justify-center rounded-md transition-colors',
    active
      ? 'bg-nav-raised text-white before:absolute before:inset-y-2.5 before:-left-[14px] before:w-[3px] before:rounded-full before:bg-clay'
      : 'text-nav-text hover:bg-white/5 hover:text-white',
  );

/** A group on the icon rail: the icon opens a card with the group's links. */
function RailGroup({ entry, counts }: { entry: NavEntry; counts: NavCounts }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const Icon = ICONS[entry.icon];
  const waiting = badgeText(counts, entryBadge(entry));
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        aria-label={waiting ? `${entry.label}, items waiting` : entry.label}
        title={entry.label}
        className={cn(
          railButton(isEntryActive(pathname, entry)),
          'data-[state=open]:bg-nav-raised',
        )}
      >
        <Icon aria-hidden="true" className="size-5" />
        {waiting ? (
          <span aria-hidden="true" className="absolute right-2 top-2 size-2 rounded-full bg-clay" />
        ) : null}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="right"
          align="start"
          sideOffset={20}
          collisionPadding={8}
          aria-label={entry.label}
          className="z-50 w-[220px] rounded-xl border border-line bg-surface p-2 shadow-[0_12px_32px_rgba(15,15,20,0.18)]"
        >
          <p className="px-3 pb-1 pt-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
            {entry.label}
          </p>
          <ul className="flex flex-col gap-1">
            {(entry.children ?? []).map((child) => {
              const active = isActive(pathname, child.href);
              const count = badgeText(counts, child.badge);
              return (
                <li key={child.href}>
                  <Link
                    href={child.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex min-h-10 items-center justify-between gap-2 rounded-md px-3 text-[13.5px] font-semibold text-ink',
                      active ? 'bg-brand-subtle' : 'hover:bg-subtle',
                    )}
                  >
                    {child.label}
                    {count ? (
                      <span className="rounded-full bg-muted px-2 text-[12px] leading-5">
                        {count}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function CollapseButton({ collapsed, onClick }: { collapsed: boolean; onClick: () => void }) {
  const Icon = collapsed ? ChevronRight : ChevronLeft;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      className="absolute -right-3.5 top-[26px] flex size-7 items-center justify-center rounded-full border border-line bg-surface text-ink shadow-[0_2px_8px_rgba(15,15,20,0.12)] hover:bg-subtle"
    >
      <Icon aria-hidden="true" className="size-4" />
    </button>
  );
}

/**
 * Navigation for signed-in pages. From 1024px a labelled sidebar that can collapse to an icon rail,
 * on tablets the rail, and on phones a bottom bar with a drawer. The choice is kept in a cookie so
 * the server renders the right width straight away.
 */
export function AppNav({
  user,
  counts,
  preference: initial,
}: {
  user: NavUser;
  counts: NavCounts;
  preference: SidebarPreference;
}) {
  const pathname = usePathname();
  const [preference, setPreference] = useState(initial);

  function choose(next: 'collapsed' | 'expanded') {
    setPreference(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <>
      <aside
        className={cn(
          'on-dark sticky top-0 z-20 h-screen w-[248px] shrink-0 flex-col bg-nav',
          preference === 'auto' && 'hidden lg:flex',
          preference === 'expanded' && 'hidden md:flex',
          preference === 'collapsed' && 'hidden',
        )}
      >
        <div className="flex h-20 shrink-0 items-center px-5">
          <Link href="/overview" aria-label="Resqyn home" className="rounded-md">
            <Logo size="sm" light />
          </Link>
        </div>
        <CollapseButton collapsed={false} onClick={() => choose('collapsed')} />
        <NavList isAdmin={user.isAdmin} counts={counts} idPrefix="sidebar" />
        <div className="shrink-0 border-t border-nav-line p-3">
          <UserMenu user={user} />
        </div>
      </aside>

      <aside
        className={cn(
          'on-dark sticky top-0 z-20 h-screen w-[72px] shrink-0 flex-col items-center bg-nav',
          preference === 'auto' && 'hidden md:flex lg:hidden',
          preference === 'collapsed' && 'hidden md:flex',
          preference === 'expanded' && 'hidden',
        )}
      >
        <div className="flex h-20 shrink-0 items-center">
          <Link href="/overview" aria-label="Resqyn home" className="rounded-md">
            <Logo size="sm" light wordmark={false} />
          </Link>
        </div>
        <CollapseButton collapsed onClick={() => choose('expanded')} />
        <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto px-[14px] pb-4">
          {navFor(user.isAdmin).map((section, index) => (
            <ul
              key={section.title}
              aria-label={section.title}
              className={cn(
                'flex flex-col items-center gap-1 py-2',
                index > 0 && 'border-t border-nav-line',
              )}
            >
              {section.entries.map((entry) => {
                if (!entry.href) {
                  return (
                    <li key={entry.id}>
                      <RailGroup entry={entry} counts={counts} />
                    </li>
                  );
                }
                const Icon = ICONS[entry.icon];
                const active = isActive(pathname, entry.href);
                return (
                  <li key={entry.id}>
                    <Link
                      href={entry.href}
                      aria-label={entry.label}
                      title={entry.label}
                      aria-current={active ? 'page' : undefined}
                      className={railButton(active)}
                    >
                      <Icon aria-hidden="true" className="size-5" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ))}
        </nav>
        <div className="shrink-0 border-t border-nav-line p-3">
          <UserMenu user={user} compact />
        </div>
      </aside>

      <MobileNav user={user} counts={counts} />
    </>
  );
}

const TABS = [
  { href: '/overview', label: 'Overview', icon: House, match: ['/overview'] },
  { href: '/discover', label: 'Discover', icon: Search, match: ['/discover'] },
  { href: '/publications', label: 'Papers', icon: FileText, match: ['/publications', '/studies'] },
  { href: '/ask', label: 'Ask', icon: Sparkle, match: ['/ask'] },
];

function MobileNav({ user, counts }: { user: NavUser; counts: NavCounts }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [openedOn, setOpenedOn] = useState(pathname);
  // Following a link closes the drawer.
  if (pathname !== openedOn) {
    setOpenedOn(pathname);
    setOpen(false);
  }
  const onTab = TABS.some((tab) => tab.match.some((href) => isActive(pathname, href)));

  const tab = (active: boolean) =>
    cn(
      'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[12px] font-medium',
      active ? 'text-ink' : 'text-ink-secondary',
    );
  const pill = (active: boolean) =>
    cn(
      'flex h-7 w-12 items-center justify-center rounded-full',
      active && 'bg-brand-subtle text-brand',
    );

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 flex h-[72px] border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {TABS.map(({ href, label, icon: Icon, match }) => {
          const active = match.some((path) => isActive(pathname, path));
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={tab(active)}
            >
              <span className={pill(active)}>
                <Icon aria-hidden="true" className="size-5" />
              </span>
              {label}
            </Link>
          );
        })}
        <Dialog.Trigger aria-label="More: open navigation" className={tab(!onTab)}>
          <span className={pill(!onTab)}>
            <Menu aria-hidden="true" className="size-5" />
          </span>
          More
        </Dialog.Trigger>
      </nav>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/45 md:hidden" />
        <Dialog.Content
          aria-describedby={undefined}
          className="on-dark fixed inset-y-0 left-0 z-50 flex w-[300px] max-w-[85vw] flex-col bg-nav md:hidden"
        >
          <Dialog.Title className="sr-only">Navigation</Dialog.Title>
          <div className="flex h-[72px] shrink-0 items-center gap-1 pl-5 pr-3">
            <Logo size="sm" light />
            <button
              type="button"
              aria-label="Search"
              onClick={() => {
                setOpen(false);
                openCommandPalette();
              }}
              className="ml-auto flex size-11 items-center justify-center rounded-md text-nav-text hover:bg-white/5"
            >
              <Search aria-hidden="true" className="size-5" />
            </button>
            <Dialog.Close
              aria-label="Close navigation"
              className="flex size-11 items-center justify-center rounded-md text-nav-text hover:bg-white/5"
            >
              <X aria-hidden="true" className="size-5" />
            </Dialog.Close>
          </div>
          <NavList
            isAdmin={user.isAdmin}
            counts={counts}
            idPrefix="drawer"
            onNavigate={() => setOpen(false)}
          />
          <div className="shrink-0 border-t border-nav-line p-3">
            <UserMenu user={user} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
