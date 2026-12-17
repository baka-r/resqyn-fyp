import type { Metadata } from 'next';
import Link from 'next/link';
import type { DashboardSummary } from '@resqyn/shared';
import { YearBars } from '@/components/dashboard/year-bars';
import { StatusBars } from '@/components/dashboard/status-bars';
import { ExportLink } from '@/components/records/export-link';
import { Page } from '@/components/shell/page';
import { ScreenHeading } from '@/components/shell/screen-heading';
import { TopBar } from '@/components/shell/top-bar';
import { Card } from '@/components/ui/card';
import { Database } from '@/components/ui/icons';
import { StatCard } from '@/components/ui/stat-card';
import { api } from '@/lib/api';
import { formatDate, formatNumber } from '@/lib/format';

export const metadata: Metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const d = await api<DashboardSummary>('/dashboard/summary');
  const studyTotal = d.studyStatuses.reduce((sum, item) => sum + item.count, 0);
  return (
    <>
      <TopBar title="Dashboard" actions={<ExportLink href={'/api/export/dashboard'} />} />
      <Page className="pt-[24px]">
        <ScreenHeading
          title="Dataset overview"
          description="Dataset activity from validated, published imports • counts, not outcomes"
        />
        <div className="mt-[18px] grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Publications"
            value={formatNumber(d.publications)}
            caption="Published publication records"
            trend={d.publicationTrend}
          />
          <StatCard
            label="Clinical studies"
            value={formatNumber(d.studies)}
            caption="Published registered studies"
            trend={d.studyTrend}
          />
          <StatCard
            label="Latest publication year"
            value={d.latestPublicationYear ?? 'n/a'}
            caption="From publication source dates"
            trend={d.publicationTrend}
          />
          <StatCard
            label="Dataset version"
            value={d.datasetVersion ?? 'n/a'}
            caption={
              d.datasetPublishedAt
                ? `Validated import, ${formatDate(d.datasetPublishedAt)}`
                : 'No validated import yet'
            }
            trend={d.publicationTrend}
          />
        </div>
        <div className="mt-4 grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_444px]">
          <Card className="px-6 pb-5 pt-6">
            <div className="flex items-start justify-between">
              <h2 className="text-[18px] font-semibold leading-6 text-ink">Publications by year</h2>
              <Link
                href="/publications"
                className="mr-3 text-[13px] font-medium leading-5 text-ink hover:underline"
              >
                View records
              </Link>
            </div>
            <p className="mt-3 text-[12.5px] leading-5 text-ink-secondary">
              Record counts, grouped by publication year
            </p>
            <div className="mt-[26px]">
              {d.publicationsByYear.length > 0 ? (
                <YearBars data={d.publicationsByYear} />
              ) : (
                <p role="status" className="py-16 text-center text-[13px] text-ink-secondary">
                  No published publications yet. Run an import and approve its disease links.
                </p>
              )}
            </div>
            <p className="mt-[14px] text-[12.5px] leading-5 text-ink-secondary">
              {formatNumber(d.publications)} publications in total
            </p>
          </Card>
          <Card className="px-6 pb-6 pt-6">
            <h2 className="text-[18px] font-semibold leading-6 text-ink">Study status</h2>
            <p className="mb-[22px] mt-4 text-[12.5px] leading-5 text-ink-secondary">
              {formatNumber(studyTotal)} studies &bull; counts, not outcomes
            </p>
            {d.studyStatuses.length > 0 ? (
              <StatusBars items={d.studyStatuses} />
            ) : (
              <p role="status" className="text-[13px] text-ink-secondary">
                No published studies yet.
              </p>
            )}
            <p className="mt-6 text-[12.5px] leading-5 text-ink-secondary">
              Unknown includes records without a reported status.
            </p>
          </Card>
        </div>
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-line bg-subtle px-5 py-[18px] text-[15px] leading-5 text-ink">
          <Database aria-hidden="true" className="size-6" strokeWidth={1.6} />
          <p>Counts describe dataset activity, not treatment effectiveness.</p>
        </div>
      </Page>
    </>
  );
}
