import type { Metadata } from 'next';
import Link from 'next/link';
import {
  STUDY_PHASES,
  STUDY_STATUSES,
  STUDY_TYPES,
  type DiseaseSummary,
  type EvidencePage,
  type StudyDetail,
  type StudySummary,
} from '@resqyn/shared';
import { PhaseBadge, StatusBadge } from '@/components/records/badges';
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
import { PHASE_LABELS, STATUS_LABELS, TYPE_LABELS } from '@/components/studies/study-labels';
import { StudyDetailPanel } from '@/components/studies/study-detail-panel';
import { Page } from '@/components/shell/page';
import { ScreenHeading } from '@/components/shell/screen-heading';
import { TopBar } from '@/components/shell/top-bar';
import { Badge } from '@/components/ui/badge';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { api, query } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatPartialDate } from '@/lib/format';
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
  const [diseases, loaded] = await Promise.all([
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
  ]);
  const disease = diseases.find((d) => d.slug === filters.disease);
  const result = loaded.state === 'ok' ? loaded.data : null;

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

  return (
    <>
      <TopBar
        title="Studies"
        parent={disease ? { label: disease.name, href: `/discover/${disease.slug}` } : undefined}
        actions={<ExportLink href={`/api/export/studies${query(filters)}`} />}
      />
      <Page>
        <RecordTypeSwitch active="studies" disease={filters.disease} q={filters.q} />
        <ScreenHeading
          title="Studies"
          description={
            disease
              ? `Registered studies linked to ${disease.name}. Registration details only: no outcomes or treatment conclusions.`
              : 'Browse registered studies. Registration details only: no outcomes or treatment conclusions are shown.'
          }
        />
        <div className="mt-[17px]">
          <ListFilters
            searchLabel="Search studies or NCT ID"
            searchPlaceholder="Search studies or NCT ID"
            searchWidthClass="w-70"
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
                separateChevron: true,
              },
              {
                name: 'status',
                label: 'Status',
                anyLabel: 'All',
                options: options(STUDY_STATUSES, STATUS_LABELS),
                separateChevron: true,
              },
              {
                name: 'type',
                label: 'Type',
                anyLabel: 'All',
                options: options(STUDY_TYPES, TYPE_LABELS),
                separateChevron: true,
              },
            ]}
            yearLabel="Start year"
          />
        </div>
        {loaded.state === 'invalid' ? <InvalidFilters href={BASE} /> : null}
        {loaded.state === 'not_in_pilot' ? <NotInPilot /> : null}
        {result ? (
          <>
            <DatasetLine
              version={result.datasetVersion}
              superseded={single(params, 'notice') === 'updated'}
              disease={disease}
            />
            <div className="mt-3 grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_366px]">
              <div className="min-w-0">
                <TableShell>
                  <Table className="min-w-[680px] [&_td]:px-3 [&_th]:px-3">
                    <caption className="sr-only">
                      Registered studies, newest start date first
                    </caption>
                    <thead>
                      <tr>
                        <Th className="w-[128px]">NCT ID</Th>
                        <Th>Title</Th>
                        <Th className="w-[96px]">Phase</Th>
                        <Th className="w-[128px]">Status</Th>
                        <Th className="w-[100px]">Type</Th>
                        <Th className="w-[104px] whitespace-nowrap">Start date</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.items.map((study) => {
                        const isSelected = study.id === selectedId;
                        return (
                          <Tr key={study.id} className={cn(isSelected && 'bg-brand-subtle')}>
                            <Td>
                              <Link
                                href={withParams(BASE, keep, { selected: study.id })}
                                aria-current={isSelected ? 'true' : undefined}
                                className="font-medium text-brand hover:underline"
                              >
                                {study.nctId}
                              </Link>
                              <span className="block text-[12px] leading-4 text-ink-secondary">
                                {study.source}
                              </span>
                            </Td>
                            <Td>
                              <span className="line-clamp-3">{study.title}</span>
                            </Td>
                            <Td>
                              <PhaseBadge phase={study.phase} />
                            </Td>
                            <Td>
                              <StatusBadge status={study.status} />
                            </Td>
                            <Td>{study.type.label}</Td>
                            <Td
                              className={cn(
                                'whitespace-nowrap',
                                !study.startOn && 'text-ink-secondary',
                              )}
                            >
                              {formatPartialDate(study.startOn, study.startPrecision)}
                            </Td>
                          </Tr>
                        );
                      })}
                    </tbody>
                  </Table>
                  {result.items.length === 0 ? (
                    <EmptyList
                      noun="studies"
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
                  noun="studies"
                />
                <section
                  aria-labelledby="availability-heading"
                  className="mt-6 rounded-xl border border-line bg-subtle px-6 py-5"
                >
                  <h2
                    id="availability-heading"
                    className="text-[15px] font-semibold leading-5 text-ink"
                  >
                    Field availability
                  </h2>
                  <div className="mt-[14px] flex flex-col gap-3 text-[13px] leading-5">
                    <p className="flex items-center gap-3">
                      <Badge tone="info" className="px-[8px] py-[5px] text-[12.5px]">
                        Not applicable
                      </Badge>
                      <span>The field does not apply to this study type.</span>
                    </p>
                    <p className="flex items-center gap-3">
                      <Badge tone="warning" className="px-[8px] py-[5px] text-[12.5px]">
                        Not reported
                      </Badge>
                      <span>No value is supplied in the source record.</span>
                    </p>
                  </div>
                  <p className="mt-4 text-[12.5px] leading-5 text-ink-secondary">
                    Unknown status is retained as Unknown; it is not treated as completed.
                  </p>
                </section>
              </div>
              {detail ? (
                <StudyDetailPanel key={detail.id} study={detail} />
              ) : requested ? (
                <DetailPanel kicker="Study detail">
                  <p role="status" className="mt-3 text-[13px] leading-5 text-ink">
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
