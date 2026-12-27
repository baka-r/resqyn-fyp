import type { Metadata } from 'next';
import type { ImportRunSummary, Page as Paged } from '@resqyn/shared';
import { AccessDenied } from '@/components/admin/access-denied';
import { AutoRefresh } from '@/components/admin/auto-refresh';
import { IngestionRunsTable } from '@/components/admin/ingestion-runs-table';
import { PageLinks } from '@/components/admin/page-links';
import { RefreshButton } from '@/components/admin/refresh-button';
import { RunImportDialog } from '@/components/admin/run-import-dialog';
import { Page } from '@/components/shell/page';
import { ScreenHeading } from '@/components/shell/screen-heading';
import { TopBar } from '@/components/shell/top-bar';
import { api, getCurrentUser, query } from '@/lib/api';
import { single, type SearchParams } from '@/lib/research';

export const metadata: Metadata = { title: 'Ingestion runs' };

const PAGE_SIZE = 25;

export default async function IngestionRunsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const requested = Number(single(await searchParams, 'page'));
  const page = Number.isInteger(requested) && requested > 0 && requested <= 100_000 ? requested : 1;
  const user = await getCurrentUser();
  const runs = user.roles.includes('admin')
    ? await api<Paged<ImportRunSummary>>(
        `/admin/import-runs${query({ page, pageSize: PAGE_SIZE })}`,
      )
    : null;

  return (
    <>
      <TopBar title="Ingestion runs" parent={{ label: 'Admin' }} />
      <Page>
        <ScreenHeading
          title="Ingestion runs"
          description="Import history from Europe PMC and ClinicalTrials.gov. Counts represent records, not quality scores."
          trailing={
            runs ? (
              <div className="flex items-center gap-2">
                <RefreshButton />
                <RunImportDialog />
              </div>
            ) : null
          }
        />
        {runs ? (
          <>
            <AutoRefresh active={runs.items.some((run) => run.status === 'running')} />
            <IngestionRunsTable runs={runs.items} total={runs.total} />
            <PageLinks
              label="Run history pages"
              base="/admin/ingestion-runs"
              params={{}}
              page={page}
              pageSize={PAGE_SIZE}
              total={runs.total}
            />
          </>
        ) : (
          <AccessDenied />
        )}
      </Page>
    </>
  );
}
