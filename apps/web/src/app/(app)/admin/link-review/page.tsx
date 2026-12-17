import type { Metadata } from 'next';
import type { LinkReviewItem } from '@resqyn/shared';
import { AccessDenied } from '@/components/admin/access-denied';
import { LinkReview } from '@/components/admin/link-review';
import { Page } from '@/components/shell/page';
import { ScreenHeading } from '@/components/shell/screen-heading';
import { TopBar } from '@/components/shell/top-bar';
import { api, getCurrentUser } from '@/lib/api';

export const metadata: Metadata = { title: 'Link review' };

export default async function LinkReviewPage() {
  const user = await getCurrentUser();
  const links = user.roles.includes('admin')
    ? await api<{ pending: number; items: LinkReviewItem[] }>('/admin/links')
    : null;

  return (
    <>
      <TopBar title="Link review" parent={{ label: 'Admin' }} />
      <Page>
        {links ? (
          <LinkReview initialItems={links.items} initialPending={links.pending} />
        ) : (
          <>
            <ScreenHeading title="Link review" />
            <AccessDenied />
          </>
        )}
      </Page>
    </>
  );
}
