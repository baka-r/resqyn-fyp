import type { Metadata } from 'next';
import Link from 'next/link';
import {
  STUDY_PHASES,
  STUDY_STATUSES,
  STUDY_TYPES,
  type DashboardSummary,
  type DiseaseSummary,
  type EvidencePage,
  type StudyDetail,
  type StudySummary,
} from '@resqyn/shared';
import { PhaseBadge, StatusBadge } from '@/components/records/badges';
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
import { PHASE_LABELS, STATUS_LABELS, TYPE_LABELS } from '@/components/studies/study-labels';
import { StudyDetailPanel } from '@/components/studies/study-detail-panel';
import { Page, PageHeader } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { api, query } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatNumber, formatPartialDate } from '@/lib/format';
import { loadList, loadRecord, single, type SearchParams } from '@/lib/research';

export const metadata: Metadata = { title: 'Studies' };

const PAGE_SIZE = 10;
const BASE = '/studies';

const options = <T extends string>(codes: readonly T[], labels: Record<T, string>) =>
  codes.map((value) => ({ value, label: labels[value] }));

export default async function StudiesPage({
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
    phase: single(params, 'phase'),
    status: single(params, 'status'),
    type: single(params, 'type'),
  };
  const latestHref = () => withParams(BASE, filters, { notice: 'updated' });
  const [diseases, loaded, summary] = await Promise.all([
    api<DiseaseSummary[]>('/diseases'),
    loadList<EvidencePage<StudySummary>>(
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
    result && summary.datasetVersion === result.datasetVersion?.label ? summary.studies : null;

  const scope = { ...filters, version: result?.datasetVersion?.label };
  const keep: Record<string, string | undefined> = {
    ...scope,
    page: result && result.page > 1 ? String(result.page) : undefined,
  };
  const requested = single(params, 'selected');
  const selectedId = requested ?? result?.items[0]?.id;
  const detail =
    result && selectedId
      ? await loadRecord<StudyDetail>(
          `${BASE}/${encodeURIComponent(selectedId)}`,
          { version: result.datasetVersion?.label, disease: filters.disease },
          latestHref,
        )
      : null;

  // A chosen record is its own view: a narrow list beside it, or the record alone on phones.
  const record = Boolean(requested && result);
  const listHref = withParams(BASE, keep, {});
  const exportHref = `/api/export/studies${query(filters)}`;

  return (
    <>
      <TopBar
        title={record ? 'Record' : 'Studies'}
        parent={
          record
            ? { label: 'Studies', href: listHref }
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
            title="Studies"
            mobileHeading={false}
            description={
              record ? (
                <span className="max-lg:hidden">Select a study to read its details.</span>
              ) : (
                <>
                  {disease
                    ? `Registered studies linked to ${disease.name}. Registration details only: no outcomes or treatment conclusions.`
                    : 'Registration details only: no outcomes or treatment conclusions are shown.'}
                  {result?.datasetVersion ? (
                    <span className="block max-md:hidden">
                      {datasetSentence(result.datasetVersion)}
                      {total !== null ? ` ${formatNumber(total)} records.` : null}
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
                    </span>
                  ) : null}
                </>
              )
            }
            actions={
              <div className="hidden md:block">
                <ExportLink href={exportHref} />
              </div>
            }
          />
        </div>
        <div className={cn('mt-4', record && 'max-lg:hidden')}>
          <RecordTypeSwitch active="studies" disease={filters.disease} q={filters.q} />
          <div className="mt-4">
            <ListFilters
              searchLabel="Search studies or NCT ID"
              searchPlaceholder="Search studies or NCT ID"
              selects={[
                {
                  name: 'disease',
                  label: 'Disease',
                  anyLabel: 'All',
                  options: diseases.map((d) => ({ value: d.slug, label: d.name })),
                },
                {
                  name: 'phase',
                  label: 'Phase',
                  anyLabel: 'All',
                  options: options(STUDY_PHASES, PHASE_LABELS),
                },
                {
                  name: 'status',
                  label: 'Status',
                  anyLabel: 'All',
                  options: options(STUDY_STATUSES, STATUS_LABELS),
                },
                {
                  name: 'type',
                  label: 'Type',
                  anyLabel: 'All',
                  options: options(STUDY_TYPES, TYPE_LABELS),
                },
              ]}
              yearLabel="Start year"
            />
          </div>
        </div>
        {/* On phones the dataset line sits under the search, as one short sentence. */}
        {result?.datasetVersion && !record ? (
          <p className="mt-3 text-[13px] leading-5 text-ink-secondary md:hidden">
            {total !== null ? `${formatNumber(total)} studies · ` : null}Dataset{' '}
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
                {formatNumber(result.total)} of {formatNumber(total)} studies match these filters
              </p>
            ) : null}
            <div
              className={cn(
                'mt-3 grid grid-cols-1 items-start gap-4',
                record
                  ? 'xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)]'
                  : 'xl:grid-cols-[minmax(0,1fr)_380px]',
              )}
            >
              <div className={cn('min-w-0', record && 'max-lg:hidden max-xl:order-2')}>
                {result.items.length === 0 ? (
                  <EmptyList
                    noun="studies"
                    filtered={filtered}
                    pastEnd={result.total > 0}
                    firstPageHref={withParams(BASE, scope, {})}
                    clearHref={BASE}
                  />
                ) : (
                  <TableShell className={cardTable.shell}>
                    <Table
                      role="table"
                      className={cn(cardTable.table, '[&_td]:lg:px-3 [&_th]:px-3')}
                    >
                      <caption className="sr-only">
                        Registered studies, newest start date first
                      </caption>
                      <thead role="rowgroup" className={cardTable.head}>
                        <tr role="row">
                          <Th role="columnheader" className="w-[132px]">
                            NCT ID
                          </Th>
                          <Th role="columnheader">Title</Th>
                          <Th role="columnheader" className={cn('w-[96px]', record && 'xl:hidden')}>
                            Phase
                          </Th>
                          <Th
                            role="columnheader"
                            className={cn('w-[124px]', record && 'xl:hidden')}
                          >
                            Status
                          </Th>
                          <Th role="columnheader" className="hidden 2xl:table-cell">
                            Type
                          </Th>
                          <Th role="columnheader" className="hidden 2xl:table-cell">
                            Start date
                          </Th>
                        </tr>
                      </thead>
                      <tbody role="rowgroup" className={cardTable.body}>
                        {result.items.map((study) => {
                          const isSelected = study.id === selectedId;
                          const started = formatPartialDate(study.startOn, study.startPrecision);
                          return (
                            <Tr
                              key={study.id}
                              role="row"
                              className={cn(cardTable.row, isSelected && 'lg:bg-brand-subtle')}
                            >
                              <Td
                                role="cell"
                                className={cn(
                                  cardTable.cell,
                                  cardTable.marker,
                                  isSelected && cardTable.markerOn,
                                  'max-lg:order-2 max-lg:text-[12px]',
                                )}
                              >
                                <Link
                                  href={withParams(BASE, keep, { selected: study.id })}
                                  aria-current={isSelected ? 'true' : undefined}
                                  className={cn(
                                    'whitespace-nowrap font-semibold text-brand hover:underline',
                                    cardTable.stretched,
                                  )}
                                >
                                  {study.nctId}
                                </Link>
                                <span className="block text-[12px] leading-4 text-ink-secondary max-lg:ml-2 max-lg:inline 2xl:hidden">
                                  {study.startOn ? started : 'Start date not reported'}
                                </span>
                              </Td>
                              <Td
                                role="cell"
                                className={cn(
                                  cardTable.cell,
                                  'max-lg:order-1 max-lg:col-span-2 max-lg:text-[14px] max-lg:font-semibold',
                                )}
                              >
                                <span className="line-clamp-3">{study.title}</span>
                              </Td>
                              <Td
                                role="cell"
                                className={cn(
                                  cardTable.cell,
                                  'max-lg:hidden',
                                  record && 'xl:hidden',
                                )}
                              >
                                <PhaseBadge phase={study.phase} />
                              </Td>
                              <Td
                                role="cell"
                                className={cn(
                                  cardTable.cell,
                                  'max-lg:order-3',
                                  record && 'xl:hidden',
                                )}
                              >
                                <StatusBadge status={study.status} />
                              </Td>
                              <Td role="cell" className="hidden 2xl:table-cell">
                                {study.type.label}
                              </Td>
                              <Td
                                role="cell"
                                className={cn(
                                  'hidden whitespace-nowrap 2xl:table-cell',
                                  !study.startOn && 'text-ink-secondary',
                                )}
                              >
                                {started}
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
                  noun="studies"
                />
                <p className="mt-3 text-[12px] leading-[18px] text-ink-secondary">
                  “Not applicable” means the field does not apply to the study type; “Not reported”
                  means the source record gives no value. An unknown status is not treated as
                  completed.
                </p>
              </div>
              {detail ? (
                <StudyDetailPanel
                  key={detail.id}
                  study={detail}
                  full={record}
                  className={cn(!record && 'max-lg:hidden')}
                />
              ) : requested ? (
                <DetailPanel kicker="Study detail">
                  <p role="status" className="mt-3 text-[13.5px] leading-5 text-ink">
                    This study is not available in the current dataset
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
