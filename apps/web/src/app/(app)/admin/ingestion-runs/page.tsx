import type { Metadata } from 'next';
import type { ImportRunSummary, Page as Paged } from '@resqyn/shared';
import { AccessDenied } from '@/components/admin/access-denied';
import { IngestionRunsTable } from '@/components/admin/ingestion-runs-table';
import { RefreshButton } from '@/components/admin/refresh-button';
import { RunImportDialog } from '@/components/admin/run-import-dialog';
import { Page } from '@/components/shell/page';
import { ScreenHeading } from '@/components/shell/screen-heading';
import { TopBar } from '@/components/shell/top-bar';
import { api, getCurrentUser, query } from '@/lib/api';

export const metadata: Metadata = { title: 'Ingestion runs' };

const PAGE_SIZE = 25;

export default async function IngestionRunsPage() {
  const user = await getCurrentUser();
  const isAdmin = user.roles.includes('admin');
  const runs = isAdmin
    ? await api<Paged<ImportRunSummary>>(
        `/admin/import-runs${query({ page: 1, pageSize: PAGE_SIZE })}`,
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
        {runs ? <IngestionRunsTable runs={runs.items} total={runs.total} /> : <AccessDenied />}
      </Page>
    </>
  );
}
