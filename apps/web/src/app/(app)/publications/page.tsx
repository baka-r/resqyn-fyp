import type { Metadata } from 'next';
import Link from 'next/link';
import type {
  DiseaseSummary,
  EvidencePage,
  PublicationDetail,
  PublicationSummary,
} from '@resqyn/shared';
import { TextLevelBadge } from '@/components/records/badges';
import { DetailPanel } from '@/components/records/detail-panel';
import { ExportLink } from '@/components/records/export-link';
import { ListFilters } from '@/components/records/list-filters';
import {
  DatasetLine,
  EmptyList,
  InvalidFilters,
  NotInPilot,
  RecordTypeSwitch,
} from '@/components/records/list-states';
import { Pager, withParams } from '@/components/records/pager';
import { PublicationDetailPanel } from '@/components/records/publication-detail-panel';
import { Page } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { Button } from '@/components/ui/button';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { api, query } from '@/lib/api';
import { cn } from '@/lib/cn';
import { loadList, loadRecord, single, type SearchParams } from '@/lib/research';

export const metadata: Metadata = { title: 'Publications' };

const PAGE_SIZE = 10;
const BASE = '/publications';

export default async function PublicationsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const filters = {
    q: single(params, 'q'),
    disease: single(params, 'disease'),
    yearFrom: single(params, 'yearFrom'),
    yearTo: single(params, 'yearTo'),
    textLevel: single(params, 'textLevel'),
    source: single(params, 'source'),
  };
  const latestHref = () => withParams(BASE, filters, { notice: 'updated' });
  const [diseases, loaded] = await Promise.all([
    api<DiseaseSummary[]>('/diseases'),
    loadList<EvidencePage<PublicationSummary>>(
      BASE,
      {
        ...filters,
        version: single(params, 'version'),
        page: single(params, 'page'),
        pageSize: PAGE_SIZE,
      },
      latestHref,
    ),
  ]);
  const disease = diseases.find((d) => d.slug === filters.disease);
  const result = loaded.state === 'ok' ? loaded.data : null;

  // Links keep the dataset version, so paging never mixes two datasets.
  const scope = { ...filters, version: result?.datasetVersion?.label };
  const keep: Record<string, string | undefined> = {
    ...scope,
    page: result && result.page > 1 ? String(result.page) : undefined,
  };
  const requested = single(params, 'selected');
  const selectedId = requested ?? result?.items[0]?.id;
  const detail =
    result && selectedId
      ? await loadRecord<PublicationDetail>(
          `${BASE}/${encodeURIComponent(selectedId)}`,
          { version: result.datasetVersion?.label, disease: filters.disease },
          latestHref,
        )
      : null;

  return (
    <>
      <TopBar
        title="Publications"
        parent={disease ? { label: disease.name, href: `/discover/${disease.slug}` } : undefined}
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
        <RecordTypeSwitch active="publications" disease={filters.disease} q={filters.q} />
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
          yearLabel="Year"
        />
        {loaded.state === 'invalid' ? <InvalidFilters href={BASE} /> : null}
        {loaded.state === 'not_in_pilot' ? <NotInPilot /> : null}
        {result ? (
          <>
            <DatasetLine
              version={result.datasetVersion}
              superseded={single(params, 'notice') === 'updated'}
              disease={disease}
            />
            <div className="mt-3 grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
              <div className="min-w-0">
                <TableShell>
                  <Table className="min-w-[560px]">
                    <caption className="sr-only">Publications, newest first</caption>
                    <thead>
                      <tr>
                        <Th>Title</Th>
                        <Th className="w-[68px]">Year</Th>
                        <Th className="w-[160px]">Identifier</Th>
                        <Th className="w-[110px]">Text</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.items.map((publication) => {
                        const isSelected = publication.id === selectedId;
                        return (
                          <Tr key={publication.id} className={cn(isSelected && 'bg-brand-subtle')}>
                            <Td>
                              <Link
                                href={withParams(BASE, keep, { selected: publication.id })}
                                aria-current={isSelected ? 'true' : undefined}
                                className="hover:underline"
                              >
                                {publication.title}
                              </Link>
                            </Td>
                            <Td>{publication.year ?? 'Not reported'}</Td>
                            <Td>
                              <span className="block break-all">
                                {publication.identifier
                                  ? `${publication.identifier.label} ${publication.identifier.value}`
                                  : 'No identifier'}
                              </span>
                              <span className="block text-[12px] leading-4 text-ink-secondary">
                                {publication.source}
                              </span>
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
                    <EmptyList
                      noun="publications"
                      filtered={Object.values(filters).some(Boolean)}
                      pastEnd={result.total > 0}
                      firstPageHref={withParams(BASE, scope, {})}
                      clearHref={BASE}
                    />
                  ) : null}
                </TableShell>
                <Pager
                  base={BASE}
                  params={scope}
                  page={result.page}
                  pageSize={PAGE_SIZE}
                  total={result.total}
                  shown={result.items.length}
                  noun="records"
                />
              </div>
              {detail ? (
                <PublicationDetailPanel key={detail.id} publication={detail} />
              ) : requested ? (
                <DetailPanel kicker="Publication detail">
                  <p role="status" className="mt-3 text-[13px] leading-5 text-ink">
                    This publication is not available in the current dataset
                    {disease ? ` for ${disease.name}` : ''}.
                  </p>
                </DetailPanel>
              ) : null}
            </div>
          </>
        ) : null}
      </Page>
    </>
  );
}
