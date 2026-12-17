import type { Metadata } from 'next';
import Link from 'next/link';
import type { DiseaseSummary, Page as Paged, StudyDetail, StudySummary } from '@resqyn/shared';
import { Badge } from '@/components/ui/badge';
import { PhaseBadge, StatusBadge } from '@/components/records/badges';
import { ListFilters } from '@/components/records/list-filters';
import { Pager, withParams } from '@/components/records/pager';
import { ExportLink } from '@/components/records/export-link';
import { Page } from '@/components/shell/page';
import { ScreenHeading } from '@/components/shell/screen-heading';
import { TopBar } from '@/components/shell/top-bar';
import { StudyDetailPanel } from '@/components/studies/study-detail-panel';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { api, query } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatPartialDate } from '@/lib/format';

export const metadata: Metadata = { title: 'Studies' };

const PAGE_SIZE = 10;

const PHASES = [
  ['EARLY_PHASE1', 'Early phase 1'],
  ['PHASE1', 'Phase 1'],
  ['PHASE1_PHASE2', 'Phase 1/2'],
  ['PHASE2', 'Phase 2'],
  ['PHASE2_PHASE3', 'Phase 2/3'],
  ['PHASE3', 'Phase 3'],
  ['PHASE4', 'Phase 4'],
  ['NA', 'Not applicable'],
  ['UNKNOWN', 'Not reported'],
] as const;
const STATUSES = [
  ['NOT_YET_RECRUITING', 'Not yet recruiting'],
  ['RECRUITING', 'Recruiting'],
  ['ENROLLING_BY_INVITATION', 'Enrolling by invitation'],
  ['ACTIVE_NOT_RECRUITING', 'Active, not recruiting'],
  ['COMPLETED', 'Completed'],
  ['SUSPENDED', 'Suspended'],
  ['TERMINATED', 'Terminated'],
  ['WITHDRAWN', 'Withdrawn'],
  ['UNKNOWN', 'Unknown'],
] as const;
const TYPES = [
  ['INTERVENTIONAL', 'Interventional'],
  ['OBSERVATIONAL', 'Observational'],
  ['EXPANDED_ACCESS', 'Expanded access'],
  ['UNKNOWN', 'Not reported'],
] as const;
const options = (list: readonly (readonly [string, string])[]) =>
  list.map(([value, label]) => ({ value, label }));

type Params = {
  q?: string;
  disease?: string;
  phase?: string;
  status?: string;
  type?: string;
  page?: string;
  selected?: string;
};

export default async function StudiesPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const filters = {
    q: params.q,
    disease: params.disease,
    phase: params.phase,
    status: params.status,
    type: params.type,
  };
  const [diseases, result] = await Promise.all([
    api<DiseaseSummary[]>('/diseases'),
    api<Paged<StudySummary>>(`/studies${query({ ...filters, page, pageSize: PAGE_SIZE })}`),
  ]);
  const selectedId = result.items.some((item) => item.id === params.selected)
    ? params.selected
    : result.items[0]?.id;
  const detail = selectedId ? await api<StudyDetail>(`/studies/${selectedId}`) : null;
  const keep: Record<string, string | undefined> = {
    ...filters,
    page: page > 1 ? String(page) : undefined,
  };
  const diseaseName = diseases.find((d) => d.slug === params.disease)?.name;

  return (
    <>
      <TopBar
        title="Studies"
        actions={<ExportLink href={`/api/export/studies${query(filters)}`} />}
      />
      <Page>
        <ScreenHeading
          title="Studies"
          description={
            diseaseName
              ? `Registered studies linked to ${diseaseName}. Registration details only: no outcomes or treatment conclusions.`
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
                name: 'phase',
                label: 'Phase',
                anyLabel: 'All',
                options: options(PHASES),
                separateChevron: true,
              },
              {
                name: 'status',
                label: 'Status',
                anyLabel: 'All',
                options: options(STATUSES),
                separateChevron: true,
              },
              {
                name: 'type',
                label: 'Type',
                anyLabel: 'All',
                options: options(TYPES),
                separateChevron: true,
              },
            ]}
          />
        </div>
        <div className="mt-4 grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_366px]">
          <div>
            <TableShell>
              <Table className="[&_td]:px-3 [&_th]:px-3">
                <thead>
                  <tr>
                    <Th className="w-[108px]">NCT ID</Th>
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
                      <Tr
                        key={study.id}
                        className={cn(isSelected && 'bg-brand-subtle')}
                        aria-selected={isSelected}
                      >
                        <Td className="font-medium text-brand">
                          <Link
                            href={withParams('/studies', keep, { selected: study.id })}
                            aria-current={isSelected ? 'true' : undefined}
                            className="hover:underline"
                          >
                            {study.nctId}
                          </Link>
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
                <p role="status" className="px-4 py-8 text-center text-[13px] text-ink-secondary">
                  No studies match the active filters. Clear a filter or search for another term.
                </p>
              ) : null}
            </TableShell>
            <Pager
              base="/studies"
              params={filters}
              page={page}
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
          {detail ? <StudyDetailPanel key={detail.id} study={detail} /> : null}
        </div>
      </Page>
    </>
  );
}
