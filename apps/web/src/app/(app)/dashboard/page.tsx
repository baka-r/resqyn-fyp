import type { Metadata } from 'next';
import Link from 'next/link';
import type { DashboardSummary, DiseaseSummary } from '@resqyn/shared';
import { Bars, STATUS_TONES } from '@/components/dashboard/status-bars';
import { YearBars } from '@/components/dashboard/year-bars';
import { ExportLink, MobileExportLink } from '@/components/records/export-link';
import { Page, PageHeader } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChartColumn, FileText, FlaskConical, Layers } from '@/components/ui/icons';
import { StatCard } from '@/components/ui/stat-card';
import { api } from '@/lib/api';
import { formatDate, formatNumber } from '@/lib/format';

export const metadata: Metadata = { title: 'Dashboard' };

const EXPORT = '/api/export/dashboard';

export default async function DashboardPage() {
  const [d, diseases] = await Promise.all([
    api<DashboardSummary>('/dashboard/summary'),
    api<DiseaseSummary[]>('/diseases'),
  ]);
  const studyTotal = d.studyStatuses.reduce((sum, item) => sum + item.count, 0);
  return (
    <>
      <TopBar title="Dashboard" mobileAction={<MobileExportLink href={EXPORT} />} />
      <Page>
        <PageHeader
          title="Dataset overview"
          description={
            <>
              <span className="max-md:hidden">Counts from validated, published imports. </span>
              Counts, not outcomes.
            </>
          }
          actions={
            <div className="hidden md:block">
              <ExportLink href={EXPORT} />
            </div>
          }
        />
        <div className="grid grid-cols-2 gap-3 md:mt-5 md:gap-4 xl:grid-cols-4">
          <StatCard
            icon={<FileText className="size-5" />}
            label="Publications"
            value={formatNumber(d.publications)}
            caption="Published records"
          />
          <StatCard
            icon={<FlaskConical className="size-5" />}
            label="Clinical studies"
            value={formatNumber(d.studies)}
            caption="Registered studies"
          />
          <StatCard
            className="max-md:hidden"
            icon={<ChartColumn className="size-5" />}
            label="Latest year"
            value={d.latestPublicationYear ?? 'n/a'}
            caption="From source dates"
          />
          <StatCard
            className="max-md:hidden"
            icon={<Layers className="size-5" />}
            label="Dataset"
            value={d.datasetVersion ?? 'n/a'}
            caption={
              d.datasetPublishedAt
                ? `Validated ${formatDate(d.datasetPublishedAt)}`
                : 'No validated import yet'
            }
          />
        </div>
        <div className="mt-3 grid grid-cols-1 items-start gap-3 md:mt-4 md:gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="flex min-w-0 flex-col gap-3 max-md:contents md:gap-4">
            <Card className="p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[16px] font-semibold leading-6 text-ink">
                  Publications by year
                </h2>
                <Link
                  href="/publications"
                  className={buttonVariants({ variant: 'link', size: 'sm' })}
                >
                  View records
                </Link>
              </div>
              <div className="mt-3">
                {d.publicationsByYear.length > 0 ? (
                  <YearBars data={d.publicationsByYear} />
                ) : (
                  <p role="status" className="py-16 text-center text-[13px] text-ink-secondary">
                    No published publications yet. Run an import and approve its disease links.
                  </p>
                )}
              </div>
              <p className="mt-3 text-[12px] leading-5 text-ink-secondary">
                {formatNumber(d.publications)} publications in total
              </p>
            </Card>
            {diseases.length > 0 ? (
              <Card className="p-5 max-md:order-last">
                <h2 className="text-[16px] font-semibold leading-6 text-ink">Records by topic</h2>
                <p className="mb-4 mt-1 text-[12px] leading-5 text-ink-secondary">
                  Publications linked to each pilot topic
                </p>
                <Bars
                  inline
                  items={diseases.map((disease, index) => ({
                    key: disease.id,
                    label: disease.name,
                    count: disease.publicationCount,
                    tone: index % 2 === 0 ? 'bg-brand' : 'bg-clay',
                  }))}
                />
              </Card>
            ) : null}
          </div>
          <Card className="p-5">
            <h2 className="text-[16px] font-semibold leading-6 text-ink">Study status</h2>
            <p className="mb-4 mt-1 text-[12px] leading-5 text-ink-secondary">
              {formatNumber(studyTotal)} studies. Counts, not outcomes.
            </p>
            {d.studyStatuses.length > 0 ? (
              <Bars
                items={d.studyStatuses.map((item) => ({
                  key: item.code,
                  label: item.label,
                  count: item.count,
                  tone: STATUS_TONES[item.code] ?? 'bg-ink-secondary',
                }))}
              />
            ) : (
              <p role="status" className="text-[13px] text-ink-secondary">
                No published studies yet.
              </p>
            )}
            <p className="mt-4 text-[12px] leading-5 text-ink-secondary">
              Unknown includes records without a reported status.
            </p>
          </Card>
        </div>
      </Page>
    </>
  );
}
