import type { Metadata } from 'next';
import Link from 'next/link';
import type {
  DashboardSummary,
  DiseaseSummary,
  EvidencePage,
  PublicationDetail,
  PublicationSummary,
} from '@resqyn/shared';
import { TextLevelBadge } from '@/components/records/badges';
import { cardTable } from '@/components/records/card-table';
import { DetailPanel } from '@/components/records/detail-panel';
import { ExportLink, MobileExportLink } from '@/components/records/export-link';
import { ListFilters } from '@/components/records/list-filters';
import {
  DatasetNotice,
  datasetSentence,
  EmptyList,
  InvalidFilters,
  NotInPilot,
  RecordTypeSwitch,
} from '@/components/records/list-states';
import { Pager, withParams } from '@/components/records/pager';
import { PublicationDetailPanel } from '@/components/records/publication-detail-panel';
import { Page, PageHeader } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { api, query } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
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
  const [diseases, loaded, summary] = await Promise.all([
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
    api<DashboardSummary>('/dashboard/summary'),
  ]);
  const disease = diseases.find((d) => d.slug === filters.disease);
  const result = loaded.state === 'ok' ? loaded.data : null;
  const filtered = Object.values(filters).some(Boolean);
  // The unfiltered total describes the current dataset only.
  const total =
    result && summary.datasetVersion === result.datasetVersion?.label ? summary.publications : null;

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

  // A chosen record is its own view: a narrow list beside it, or the record alone on phones.
  const record = Boolean(requested && result);
  const listHref = withParams(BASE, keep, {});
  const exportHref = `/api/export/publications${query(filters)}`;

  return (
    <>
      <TopBar
        title={record ? 'Record' : 'Publications'}
        parent={
          record
            ? { label: 'Publications', href: listHref }
            : disease
              ? { label: disease.name, href: `/discover/${disease.slug}` }
              : undefined
        }
        back={record ? listHref : undefined}
        mobileAction={record ? undefined : <MobileExportLink href={exportHref} />}
      />
      <Page>
        <div className={cn(record && 'max-lg:sr-only')}>
          <PageHeader
            title="Publications"
            mobileHeading={false}
            description={
              record ? (
                <span className="max-lg:hidden">Select a record to read its details.</span>
              ) : result?.datasetVersion ? (
                <>
                  <span className="max-md:hidden">
                    {datasetSentence(result.datasetVersion)}
                    {total !== null ? ` ${formatNumber(total)} records.` : null}
                  </span>
                  {disease ? (
                    <>
                      {' '}
                      <Link
                        href={`/discover/${disease.slug}?tab=coverage`}
                        className="text-brand underline"
                      >
                        Coverage for {disease.name}
                      </Link>
                    </>
                  ) : null}
                </>
              ) : undefined
            }
            actions={
              <div className="hidden md:block">
                <ExportLink href={exportHref} />
              </div>
            }
          />
        </div>
        <div className={cn('mt-4', record && 'max-lg:hidden')}>
          <RecordTypeSwitch active="publications" disease={filters.disease} q={filters.q} />
          <div className="mt-4">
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
          </div>
        </div>
        {/* On phones the dataset line sits under the search, as one short sentence. */}
        {result?.datasetVersion && !record ? (
          <p className="mt-3 text-[13px] leading-5 text-ink-secondary md:hidden">
            {total !== null ? `${formatNumber(total)} records · ` : null}Dataset{' '}
            {result.datasetVersion.label}
          </p>
        ) : null}
        {loaded.state === 'invalid' ? <InvalidFilters href={BASE} /> : null}
        {loaded.state === 'not_in_pilot' ? <NotInPilot /> : null}
        {result ? (
          <>
            <DatasetNotice
              version={result.datasetVersion}
              superseded={single(params, 'notice') === 'updated'}
            />
            {filtered && total !== null && result.total > 0 && !record ? (
              <p className="mt-3 text-[13px] leading-5 text-ink-secondary">
                {formatNumber(result.total)} of {formatNumber(total)} publications match these
                filters
              </p>
            ) : null}
            <div
              className={cn(
                'mt-3 grid grid-cols-1 items-start gap-4',
                record
                  ? 'xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)]'
                  : 'xl:grid-cols-[minmax(0,1fr)_392px]',
              )}
            >
              <div className={cn('min-w-0', record && 'max-lg:hidden max-xl:order-2')}>
                {result.items.length === 0 ? (
                  <EmptyList
                    noun="publications"
                    filtered={filtered}
                    pastEnd={result.total > 0}
                    firstPageHref={withParams(BASE, scope, {})}
                    clearHref={BASE}
                  />
                ) : (
                  <TableShell className={cardTable.shell}>
                    <Table role="table" className={cardTable.table}>
                      <caption className="sr-only">Publications, newest first</caption>
                      <thead role="rowgroup" className={cardTable.head}>
                        <tr role="row">
                          <Th role="columnheader">Title</Th>
                          <Th role="columnheader" className="w-[62px]">
                            Year
                          </Th>
                          <Th
                            role="columnheader"
                            className={cn('w-[132px]', record && 'xl:hidden')}
                          >
                            Identifier
                          </Th>
                          <Th role="columnheader" className={cn('w-[96px]', record && 'xl:hidden')}>
                            Text
                          </Th>
                        </tr>
                      </thead>
                      <tbody role="rowgroup" className={cardTable.body}>
                        {result.items.map((publication) => {
                          const isSelected = publication.id === selectedId;
                          return (
                            <Tr
                              key={publication.id}
                              role="row"
                              className={cn(cardTable.row, isSelected && 'lg:bg-brand-subtle')}
                            >
                              <Td
                                role="cell"
                                className={cn(
                                  cardTable.cell,
                                  cardTable.marker,
                                  isSelected && cardTable.markerOn,
                                  'max-lg:order-1 max-lg:col-span-2',
                                )}
                              >
                                <Link
                                  href={withParams(BASE, keep, { selected: publication.id })}
                                  aria-current={isSelected ? 'true' : undefined}
                                  className={cn(
                                    'hover:underline max-lg:line-clamp-3 max-lg:text-[14px] max-lg:font-semibold',
                                    cardTable.stretched,
                                  )}
                                >
                                  {publication.title}
                                </Link>
                              </Td>
                              <Td role="cell" className={cn(cardTable.cell, 'max-lg:hidden')}>
                                {publication.year ?? 'Not reported'}
                              </Td>
                              <Td
                                role="cell"
                                className={cn(
                                  cardTable.cell,
                                  'max-lg:order-2 max-lg:text-[12px] max-lg:text-ink-secondary',
                                  record && 'xl:hidden',
                                )}
                              >
                                <span className="block break-all font-semibold max-lg:inline max-lg:font-normal">
                                  {publication.identifier
                                    ? `${publication.identifier.label} ${publication.identifier.value}`
                                    : 'No identifier'}
                                  {publication.year ? (
                                    <span className="lg:hidden"> · {publication.year}</span>
                                  ) : null}
                                </span>
                                <span className="block text-[12px] leading-4 text-ink-secondary max-lg:hidden">
                                  {publication.source}
                                </span>
                              </Td>
                              <Td
                                role="cell"
                                className={cn(
                                  cardTable.cell,
                                  'max-lg:order-3',
                                  record && 'xl:hidden',
                                )}
                              >
                                <TextLevelBadge level={publication.textLevel} />
                              </Td>
                            </Tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  </TableShell>
                )}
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
                <PublicationDetailPanel
                  key={detail.id}
                  publication={detail}
                  full={record}
                  className={cn(!record && 'max-lg:hidden')}
                />
              ) : requested ? (
                <DetailPanel kicker="Publication detail">
                  <p role="status" className="mt-3 text-[13.5px] leading-5 text-ink">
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
