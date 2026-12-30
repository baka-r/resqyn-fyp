import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import type { LinkReviewPage, SavedRecord } from '@resqyn/shared';
import { AppNav } from '@/components/shell/app-nav';
import { CommandPalette } from '@/components/shell/command-palette';
import { SIDEBAR_COOKIE, sidebarPreference, type NavCounts } from '@/components/shell/nav';
import { OfflineBanner } from '@/components/shell/offline-banner';
import { api, ApiError, getCurrentUser } from '@/lib/api';

/** A badge is a convenience: if its count cannot be read, show none. */
async function count<T>(path: string, read: (body: T) => number): Promise<number | undefined> {
  try {
    return read(await api<T>(path));
  } catch (error) {
    if (error instanceof ApiError) return undefined;
    throw error;
  }
}

/** Signed-in pages: navigation on the left, each page renders its own top bar and content. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  const isAdmin = user.roles.includes('admin');
  const [saved, pendingLinks, jar] = await Promise.all([
    count<SavedRecord[]>('/workspace', (records) => records.length),
    isAdmin
      ? count<LinkReviewPage>('/admin/links?status=pending&pageSize=1', (body) => body.pending)
      : undefined,
    cookies(),
  ]);
  const counts: NavCounts = {};
  if (saved !== undefined) counts.saved = saved;
  if (pendingLinks !== undefined) counts.pendingLinks = pendingLinks;

  return (
    <div className="flex min-h-screen bg-canvas">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-action focus:px-3 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <AppNav
        user={{ displayName: user.displayName, email: user.email, isAdmin }}
        counts={counts}
        preference={sidebarPreference(jar.get(SIDEBAR_COOKIE)?.value)}
      />
      <div id="main" tabIndex={-1} className="flex min-w-0 flex-1 flex-col pb-[72px] md:pb-0">
        <OfflineBanner />
        {children}
      </div>
      <CommandPalette isAdmin={isAdmin} />
    </div>
  );
}
