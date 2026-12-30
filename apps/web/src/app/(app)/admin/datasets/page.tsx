import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import type { DatasetPreview, DatasetVersionSummary, Page as Paged } from '@resqyn/shared';
import { AccessDenied } from '@/components/admin/access-denied';
import { PageLinks } from '@/components/admin/page-links';
import { factTable } from '@/components/records/card-table';
import { PublishDataset } from '@/components/admin/publish-dataset';
import { Page, PageHeader } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { CircleAlert, Layers, Shield } from '@/components/ui/icons';
import { StatCard } from '@/components/ui/stat-card';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { api, getCurrentUser, query } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatDate, formatDateTime, formatNumber } from '@/lib/format';
import { single, type SearchParams } from '@/lib/research';

export const metadata: Metadata = { title: 'Datasets' };

const PAGE_SIZE = 10;

export default async function DatasetsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const requested = Number(single(await searchParams, 'page'));
  const page = Number.isInteger(requested) && requested > 0 && requested <= 100_000 ? requested : 1;
  const user = await getCurrentUser();
  if (!user.roles.includes('admin')) {
    return (
      <>
        <TopBar title="Datasets" parent={{ label: 'Admin' }} back="/overview" />
        <Page>
          <PageHeader title="Datasets" />
          <AccessDenied />
        </Page>
      </>
    );
  }
  const [preview, versions] = await Promise.all([
    api<DatasetPreview>('/admin/datasets/preview'),
    api<Paged<DatasetVersionSummary>>(`/admin/datasets${query({ page, pageSize: PAGE_SIZE })}`),
  ]);
  const changes = [
    ['Publications', preview.publications],
    ['Studies', preview.studies],
    ['Disease links', preview.links],
  ] as const;

  const th = (labels: string[]) => (
    <thead role="rowgroup" className={factTable.head}>
      <tr role="row">
        {labels.map((label) => (
          <Th key={label} role="columnheader">
            {label}
          </Th>
        ))}
      </tr>
    </thead>
  );
  const cell = (label: string, value: ReactNode, className?: string) => (
    <Td role="cell" data-label={label} className={cn(factTable.cell, className)}>
      {value}
    </Td>
  );

  return (
    <>
      <TopBar title="Datasets" parent={{ label: 'Admin' }} back="/overview" />
      <Page>
        <PageHeader
          title="Datasets"
          mobileHeading={false}
          description={
            <span className="max-md:hidden">
              Researchers see only the published version. Imports and decisions change nothing until
              you publish.
            </span>
          }
          actions={<PublishDataset preview={preview} />}
        />
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
          <StatCard
            icon={<Layers className="size-5" />}
            label="Current version"
            value={preview.current?.label ?? 'None yet'}
            caption={
              preview.current
                ? `Published ${formatDate(preview.current.publishedAt)}`
                : 'Nothing published'
            }
          />
          <StatCard
            icon={<Shield className="size-5" />}
            label="Links waiting"
            value={formatNumber(preview.pendingLinks)}
            caption="Left out until reviewed"
          />
          <StatCard
            className="max-md:hidden"
            icon={<CircleAlert className="size-5" />}
            label="Rejected records"
            value={formatNumber(preview.rejectedRecords)}
            caption="Left out of every version"
          />
        </div>
        <h2 className="mt-6 text-[16px] font-semibold leading-6 text-ink">
          {preview.current
            ? `Changes since ${preview.current.label}`
            : 'Ready for the first version'}
        </h2>
        <TableShell className={cn('mt-3', factTable.shell)}>
          <Table role="table" className={cn('min-w-[520px]', factTable.table)}>
            {th(['Content', 'Eligible now', 'Added', 'Changed', 'Removed'])}
            <tbody role="rowgroup" className={factTable.body}>
              {changes.map(([label, change]) => (
                <Tr key={label} role="row" className={factTable.row}>
                  {cell('Content', label, 'font-semibold')}
                  {cell('Eligible now', formatNumber(change.eligible))}
                  {cell('Added', formatNumber(change.added))}
                  {cell('Changed', formatNumber(change.changed))}
                  {cell('Removed', formatNumber(change.removed))}
                </Tr>
              ))}
            </tbody>
          </Table>
        </TableShell>
        {preview.canPublish ? null : (
          <p className="mt-3 text-[13px] leading-5 text-ink-secondary">
            There is nothing new to publish.
          </p>
        )}

        <h2 className="mt-6 text-[16px] font-semibold leading-6 text-ink">Version history</h2>
        {versions.total === 0 ? (
          <Card className="mt-3 p-5">
            <p className="text-[13.5px] leading-5 text-ink-secondary">No version published yet.</p>
          </Card>
        ) : (
          <TableShell className={cn('mt-3', factTable.shell)}>
            <Table role="table" className={cn('min-w-[760px]', factTable.table)}>
              {th(['Version', 'Published', 'By', 'Publications', 'Studies', 'Links', 'Note'])}
              <tbody role="rowgroup" className={factTable.body}>
                {versions.items.map((version) => (
                  <Tr key={version.label} role="row" className={factTable.row}>
                    {cell(
                      'Version',
                      <span className="whitespace-nowrap font-semibold">
                        {version.label}{' '}
                        {version.isCurrent ? <Badge tone="success">Current</Badge> : null}
                      </span>,
                    )}
                    {cell('Published', formatDateTime(version.publishedAt))}
                    {cell('By', version.publishedBy ?? 'System upgrade')}
                    {cell('Publications', formatNumber(version.publications))}
                    {cell('Studies', formatNumber(version.studies))}
                    {cell('Links', formatNumber(version.links))}
                    {cell(
                      'Note',
                      version.note ?? '—',
                      'max-w-[240px] break-words max-md:max-w-none',
                    )}
                  </Tr>
                ))}
              </tbody>
            </Table>
          </TableShell>
        )}
        <PageLinks
          label="Version history pages"
          base="/admin/datasets"
          params={{}}
          page={page}
          pageSize={PAGE_SIZE}
          total={versions.total}
        />
      </Page>
    </>
  );
}
