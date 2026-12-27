import type { Metadata } from 'next';
import type { DatasetPreview, DatasetVersionSummary, Page as Paged } from '@resqyn/shared';
import { AccessDenied } from '@/components/admin/access-denied';
import { PageLinks } from '@/components/admin/page-links';
import { PublishDataset } from '@/components/admin/publish-dataset';
import { Page } from '@/components/shell/page';
import { ScreenHeading } from '@/components/shell/screen-heading';
import { TopBar } from '@/components/shell/top-bar';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { api, getCurrentUser, query } from '@/lib/api';
import { formatDateTime, formatNumber } from '@/lib/format';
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
        <TopBar title="Datasets" parent={{ label: 'Admin' }} />
        <Page>
          <ScreenHeading title="Datasets" />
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

  return (
    <>
      <TopBar title="Datasets" parent={{ label: 'Admin' }} />
      <Page>
        <ScreenHeading
          title="Datasets"
          description="Researchers see only the current published version. Imports and link decisions change nothing for them until you publish."
          trailing={<PublishDataset preview={preview} />}
        />
        <h2 className="mt-6 text-[15px] font-semibold leading-5 text-ink">
          {preview.current
            ? `Changes since ${preview.current.label}`
            : 'Ready for the first version'}
        </h2>
        <TableShell className="mt-3">
          <Table className="min-w-[520px]">
            <thead>
              <tr>
                <Th>Content</Th>
                <Th>Eligible now</Th>
                <Th>Added</Th>
                <Th>Changed</Th>
                <Th>Removed</Th>
              </tr>
            </thead>
            <tbody>
              {changes.map(([label, change]) => (
                <Tr key={label}>
                  <Td>{label}</Td>
                  <Td>{formatNumber(change.eligible)}</Td>
                  <Td>{formatNumber(change.added)}</Td>
                  <Td>{formatNumber(change.changed)}</Td>
                  <Td>{formatNumber(change.removed)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </TableShell>
        <p className="mt-3 text-[12.5px] leading-[18px] text-ink-secondary">
          Left out: {formatNumber(preview.pendingLinks)} links waiting for review and{' '}
          {formatNumber(preview.rejectedRecords)} rejected records.
          {preview.canPublish ? '' : ' There is nothing new to publish.'}
        </p>

        <h2 className="mt-8 text-[15px] font-semibold leading-5 text-ink">Version history</h2>
        {versions.total === 0 ? (
          <Card className="mt-3 p-6">
            <p className="text-[13px] leading-5 text-ink-secondary">No version published yet.</p>
          </Card>
        ) : (
          <TableShell className="mt-3">
            <Table className="min-w-[760px]">
              <thead>
                <tr>
                  <Th>Version</Th>
                  <Th>Published</Th>
                  <Th>By</Th>
                  <Th>Publications</Th>
                  <Th>Studies</Th>
                  <Th>Links</Th>
                  <Th>Note</Th>
                </tr>
              </thead>
              <tbody>
                {versions.items.map((version) => (
                  <Tr key={version.label}>
                    <Td className="whitespace-nowrap">
                      {version.label}{' '}
                      {version.isCurrent ? <Badge tone="success">Current</Badge> : null}
                    </Td>
                    <Td>{formatDateTime(version.publishedAt)}</Td>
                    <Td>{version.publishedBy ?? 'System upgrade'}</Td>
                    <Td>{formatNumber(version.publications)}</Td>
                    <Td>{formatNumber(version.studies)}</Td>
                    <Td>{formatNumber(version.links)}</Td>
                    <Td className="max-w-[240px] break-words">{version.note ?? '—'}</Td>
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
