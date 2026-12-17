import type { ReactNode } from 'react';
import { Sidebar } from '@/components/shell/sidebar';
import { getCurrentUser } from '@/lib/api';

/** Signed-in pages: sidebar on the left, each page renders its own top bar and content. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  return (
    <div className="flex min-h-screen bg-surface">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-action focus:px-3 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <Sidebar user={{ displayName: user.displayName, email: user.email, roles: user.roles }} />
      <div id="main" className="flex min-w-0 flex-1 flex-col">
        {children}
      </div>
    </div>
  );
}
