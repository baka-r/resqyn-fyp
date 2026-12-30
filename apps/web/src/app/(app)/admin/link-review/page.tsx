import type { Metadata } from 'next';
import type { LinkReviewPage } from '@resqyn/shared';
import { AccessDenied } from '@/components/admin/access-denied';
import { LinkReview } from '@/components/admin/link-review';
import { PageLinks } from '@/components/admin/page-links';
import { Page, PageHeader } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { api, getCurrentUser, query } from '@/lib/api';
import { single, type SearchParams } from '@/lib/research';

export const metadata: Metadata = { title: 'Link review' };

const PAGE_SIZE = 25;

export default async function LinkReviewPageRoute({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const view = single(params, 'status') === 'reviewed' ? 'reviewed' : 'pending';
  const requested = Number(single(params, 'page'));
  const page = Number.isInteger(requested) && requested > 0 && requested <= 100_000 ? requested : 1;
  const user = await getCurrentUser();
  const links = user.roles.includes('admin')
    ? await api<LinkReviewPage>(`/admin/links${query({ status: view, page, pageSize: PAGE_SIZE })}`)
    : null;

  return (
    <>
      <TopBar title="Link review" parent={{ label: 'Admin' }} back="/overview" />
      <Page>
        {links ? (
          <>
            <LinkReview key={`${view}:${page}`} data={links} view={view} />
            <PageLinks
              label="Link review pages"
              base="/admin/link-review"
              params={{ status: view === 'reviewed' ? 'reviewed' : undefined }}
              page={page}
              pageSize={PAGE_SIZE}
              total={links.total}
            />
          </>
        ) : (
          <>
            <PageHeader title="Link review" />
            <AccessDenied />
          </>
        )}
      </Page>
    </>
  );
}
