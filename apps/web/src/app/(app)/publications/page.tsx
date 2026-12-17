import type { Metadata } from 'next';
import Link from 'next/link';
import type {
  DiseaseSummary,
  Page as Paged,
  PublicationDetail,
  PublicationSummary,
} from '@resqyn/shared';
import { TextLevelBadge } from '@/components/records/badges';
import { ListFilters } from '@/components/records/list-filters';
import { Pager, withParams } from '@/components/records/pager';
import { PublicationDetailPanel } from '@/components/records/publication-detail-panel';
import { ExportLink } from '@/components/records/export-link';
import { Page } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { Button } from '@/components/ui/button';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { api, query } from '@/lib/api';
import { cn } from '@/lib/cn';

export const metadata: Metadata = { title: 'Publications' };

const PAGE_SIZE = 10;
const YEAR_OPTIONS = ['2024', '2020', '2015', '2010', '2000'].map((year) => ({
  value: year,
  label: `${year} or later`,
}));

type Params = {
  q?: string;
  disease?: string;
  yearFrom?: string;
  textLevel?: string;
  source?: string;
  page?: string;
  selected?: string;
};

export default async function PublicationsPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const filters = {
    q: params.q,
    disease: params.disease,
    yearFrom: params.yearFrom,
    textLevel: params.textLevel,
    source: params.source,
  };
  const [diseases, result] = await Promise.all([
    api<DiseaseSummary[]>('/diseases'),
    api<Paged<PublicationSummary>>(
      `/publications${query({ ...filters, page, pageSize: PAGE_SIZE })}`,
    ),
  ]);
  const selectedId = result.items.some((item) => item.id === params.selected)
    ? params.selected
    : result.items[0]?.id;
  const detail = selectedId ? await api<PublicationDetail>(`/publications/${selectedId}`) : null;
  const keep: Record<string, string | undefined> = {
    ...filters,
    page: page > 1 ? String(page) : undefined,
  };

  return (
    <>
      <TopBar
        title="Publications"
        actions={
          <>
            <ExportLink href={`/api/export/publications${query(filters)}`} />
            <Button size="sm" disabled title="Saving filters is not part of the first release">
              Save filter
            </Button>
          </>
        }
      />
      <Page>
        <h1 className="sr-only">Publications</h1>
        <ListFilters
          searchLabel="Search within publications"
          searchPlaceholder="Search within publications"
          selects={[
            {
              name: 'disease',
              label: 'Disease',
              anyLabel: 'All',
              options: diseases.map((d) => ({ value: d.slug, label: d.name })),
            },
            { name: 'yearFrom', label: 'Year', anyLabel: 'Any', options: YEAR_OPTIONS },
            {
              name: 'textLevel',
              label: 'Text level',
              anyLabel: 'Any',
              options: [
                { value: 'open_access_full_text', label: 'Open full text' },
                { value: 'abstract', label: 'Abstract only' },
                { value: 'title_only', label: 'Title only' },
              ],
            },
            {
              name: 'source',
              label: 'Source',
              anyLabel: 'Any',
              options: [{ value: 'europe_pmc', label: 'Europe PMC' }],
            },
          ]}
        />
        <div className="mt-5 grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div>
            <TableShell>
              <Table>
                <thead>
                  <tr>
                    <Th>Title</Th>
                    <Th className="w-[68px]">Year</Th>
                    <Th className="w-[140px]">Identifier</Th>
                    <Th className="w-[126px]">Text</Th>
                  </tr>
                </thead>
                <tbody>
                  {result.items.map((publication) => {
                    const isSelected = publication.id === selectedId;
                    return (
                      <Tr
                        key={publication.id}
                        className={cn(isSelected && 'bg-brand-subtle')}
                        aria-selected={isSelected}
                      >
                        <Td>
                          <Link
                            href={withParams('/publications', keep, { selected: publication.id })}
                            aria-current={isSelected ? 'true' : undefined}
                            className="hover:underline"
                          >
                            {publication.title}
                          </Link>
                        </Td>
                        <Td>{publication.year ?? 'n/a'}</Td>
                        <Td>
                          {publication.identifier
                            ? `${publication.identifier.label} ${publication.identifier.value}`
                            : 'Not reported'}
                        </Td>
                        <Td>
                          <TextLevelBadge level={publication.textLevel} />
                        </Td>
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>
              {result.items.length === 0 ? (
                <p role="status" className="px-4 py-8 text-center text-[13px] text-ink-secondary">
                  No publications match the active filters. Clear a filter or search for another
                  term.
                </p>
              ) : null}
            </TableShell>
            <Pager
              base="/publications"
              params={filters}
              page={page}
              pageSize={PAGE_SIZE}
              total={result.total}
              shown={result.items.length}
              noun="records"
            />
          </div>
          {detail ? <PublicationDetailPanel key={detail.id} publication={detail} /> : null}
        </div>
      </Page>
    </>
  );
}
