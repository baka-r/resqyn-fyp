/** The navigation model: one list used by the sidebar, the icon rail, the drawer and the palette. */

export type NavIcon = 'home' | 'spark' | 'bookmark' | 'user' | 'layers' | 'chart' | 'shield';

export type NavBadge = 'saved' | 'pendingLinks';

export interface NavLink {
  href: string;
  label: string;
  badge?: NavBadge;
}

export interface NavEntry {
  id: string;
  label: string;
  icon: NavIcon;
  /** Set on a plain item; a group has children instead. */
  href?: string;
  badge?: NavBadge;
  children?: NavLink[];
}

export interface NavSection {
  title: string;
  adminOnly?: boolean;
  entries: NavEntry[];
}

export const NAV: NavSection[] = [
  {
    title: 'Work',
    entries: [
      { id: 'overview', label: 'Overview', icon: 'home', href: '/overview' },
      { id: 'ask', label: 'Ask Resqyn', icon: 'spark', href: '/ask' },
      {
        id: 'workspace',
        label: 'Saved records',
        icon: 'bookmark',
        href: '/workspace',
        badge: 'saved',
      },
      { id: 'account', label: 'Account', icon: 'user', href: '/account' },
    ],
  },
  {
    title: 'Modules',
    entries: [
      {
        id: 'evidence',
        label: 'Evidence',
        icon: 'layers',
        children: [
          { href: '/discover', label: 'Discover' },
          { href: '/publications', label: 'Publications' },
          { href: '/studies', label: 'Studies' },
        ],
      },
      { id: 'dashboard', label: 'Dashboard', icon: 'chart', href: '/dashboard' },
    ],
  },
  {
    title: 'Admin',
    adminOnly: true,
    entries: [
      {
        id: 'administration',
        label: 'Administration',
        icon: 'shield',
        children: [
          { href: '/admin/ingestion-runs', label: 'Ingestion runs' },
          { href: '/admin/link-review', label: 'Link review', badge: 'pendingLinks' },
          { href: '/admin/datasets', label: 'Datasets' },
        ],
      },
    ],
  },
];

export function navFor(isAdmin: boolean): NavSection[] {
  return NAV.filter((section) => isAdmin || !section.adminOnly);
}

/** A page under a link's path also marks the link (a disease profile under Discover). */
export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function isEntryActive(pathname: string, entry: NavEntry): boolean {
  if (entry.href) return isActive(pathname, entry.href);
  return (entry.children ?? []).some((child) => isActive(pathname, child.href));
}

export type NavCounts = Partial<Record<NavBadge, number>>;

/** The number on a navigation item; nothing for zero or an unknown count. */
export function badgeText(counts: NavCounts, badge: NavBadge | undefined): string | null {
  const count = badge ? counts[badge] : undefined;
  if (!count) return null;
  return count > 99 ? '99+' : String(count);
}

/** A group shows the badge of its children. */
export function entryBadge(entry: NavEntry): NavBadge | undefined {
  return entry.badge ?? entry.children?.find((child) => child.badge)?.badge;
}

export type SidebarPreference = 'collapsed' | 'expanded' | 'auto';

export const SIDEBAR_COOKIE = 'rq_sidebar';

export function sidebarPreference(value: string | undefined): SidebarPreference {
  return value === 'collapsed' || value === 'expanded' ? value : 'auto';
}
