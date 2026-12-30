import type { Metadata } from 'next';
import type { ImportRunSummary, Page as Paged } from '@resqyn/shared';
import { AccessDenied } from '@/components/admin/access-denied';
import { AutoRefresh } from '@/components/admin/auto-refresh';
import { IngestionRunsTable } from '@/components/admin/ingestion-runs-table';
import { PageLinks } from '@/components/admin/page-links';
import { RefreshButton } from '@/components/admin/refresh-button';
import { RunImportDialog } from '@/components/admin/run-import-dialog';
import { Page, PageHeader } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { Check, Database, TriangleAlert } from '@/components/ui/icons';
import { StatCard } from '@/components/ui/stat-card';
import { api, getCurrentUser, query } from '@/lib/api';
import { formatDate, formatDateTime, formatNumber } from '@/lib/format';
import { single, type SearchParams } from '@/lib/research';

export const metadata: Metadata = { title: 'Ingestion runs' };

const PAGE_SIZE = 25;
/** The summary tiles look at this many of the newest runs (the most one request returns). */
const RECENT = 100;

export default async function IngestionRunsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const requested = Number(single(await searchParams, 'page'));
  const page = Number.isInteger(requested) && requested > 0 && requested <= 100_000 ? requested : 1;
  const user = await getCurrentUser();
  const admin = user.roles.includes('admin');
  const load = (number: number, size: number) =>
    api<Paged<ImportRunSummary>>(`/admin/import-runs${query({ page: number, pageSize: size })}`);
  const [runs, recent] = admin
    ? await Promise.all([load(page, PAGE_SIZE), load(1, RECENT)])
    : [null, null];
  const lastSuccess = recent?.items.find((run) => run.status === 'succeeded');
  const attention = recent?.items.filter(
    (run) => run.status === 'failed' || run.status === 'partial',
  ).length;

  return (
    <>
      <TopBar
        title="Ingestion runs"
        parent={{ label: 'Admin' }}
        back="/overview"
        mobileAction={runs ? <RefreshButton icon /> : undefined}
      />
      <Page>
        <PageHeader
          title="Ingestion runs"
          mobileHeading={false}
          description={
            <span className="max-md:hidden">
              Import history from Europe PMC and ClinicalTrials.gov. Counts are records, not quality
              scores.
            </span>
          }
          actions={
            runs ? (
              <div className="flex w-full items-center gap-2 md:w-auto">
                <div className="max-md:hidden">
                  <RefreshButton />
                </div>
                <RunImportDialog />
              </div>
            ) : null
          }
        />
        {runs && recent ? (
          <>
            <div className="mt-4 grid grid-cols-3 gap-4 max-md:hidden">
              <StatCard
                icon={<Database className="size-5" />}
                label="Runs"
                value={formatNumber(runs.total)}
                caption="All time"
              />
              <StatCard
                icon={<Check className="size-5" />}
                label="Last successful run"
                value={lastSuccess ? formatDateTime(lastSuccess.startedAt).slice(-5) : 'None yet'}
                caption={
                  lastSuccess
                    ? `${lastSuccess.source}, ${formatDate(lastSuccess.startedAt)}`
                    : 'No run has succeeded'
                }
              />
              <StatCard
                icon={<TriangleAlert className="size-5" />}
                label="Need attention"
                value={formatNumber(attention ?? 0)}
                caption={
                  recent.total > RECENT
                    ? `Failed or partial, last ${RECENT} runs`
                    : 'Failed or partial'
                }
              />
            </div>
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
