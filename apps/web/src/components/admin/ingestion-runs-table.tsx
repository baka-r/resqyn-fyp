'use client';

import { Fragment, useEffect, useState } from 'react';
import type { ImportRunError, ImportRunSummary } from '@resqyn/shared';
import { cardTable } from '@/components/records/card-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CircleAlert, Database } from '@/components/ui/icons';
import { StateCard } from '@/components/ui/state';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { backend } from '@/lib/client-api';
import { cn } from '@/lib/cn';
import { formatDate, formatDateTime, formatNumber } from '@/lib/format';
import { defaultRunId, ERROR_PAGE_SIZE, outcomeLabel, RUN_STATUS } from './run-status';

interface RunErrors {
  total: number;
  errors: ImportRunError[];
}

function StatusBadge({ status }: { status: ImportRunSummary['status'] }) {
  const meta = RUN_STATUS[status];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

const detailGrid =
  'grid grid-cols-[minmax(110px,160px)_minmax(0,1fr)] gap-x-3 gap-y-2 text-[13.5px] leading-5';

/** When the run happened, what it asked the source for and what became of the records. */
function RunFacts({ run }: { run: ImportRunSummary }) {
  const window =
    run.windowStart || run.windowEnd
      ? `${formatDate(run.windowStart)} to ${formatDate(run.windowEnd)}`
      : 'No date window';
  const facts: [string, string][] = [
    ['Disease', run.disease ?? 'All approved diseases'],
    ['Query sent', run.query],
    ['Publication window', window],
    ['Finished', run.finishedAt ? formatDateTime(run.finishedAt) : 'Not finished'],
    ['Record outcome', outcomeLabel(run) ?? 'Not recorded for this run'],
    ['Source last revised', formatDate(run.sourceUpdatedOn)],
  ];
  return (
    <dl className={cn('mt-4', detailGrid)}>
      {facts.map(([label, value]) => (
        <Fragment key={label}>
          <dt className="text-ink-secondary">{label}</dt>
          <dd className="min-w-0 break-words text-ink">{value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

function ErrorList({ run }: { run: ImportRunSummary }) {
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; data: RunErrors | 'failed' } | null>(null);
  const hasErrors = run.invalid > 0 || run.status === 'failed';
  const key = `${run.id}:${page}:${attempt}`;

  useEffect(() => {
    if (!hasErrors) return;
    let cancelled = false;
    backend<RunErrors>(
      `admin/import-runs/${run.id}/errors?page=${page}&pageSize=${ERROR_PAGE_SIZE}`,
    )
      .then((data) => {
        if (!cancelled) setLoaded({ key, data });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key, data: 'failed' });
      });
    return () => {
      cancelled = true;
    };
  }, [run.id, page, key, hasErrors]);

  const current = loaded?.key === key ? loaded.data : null;
  const errors = current && current !== 'failed' ? current : null;
  const pages = errors ? Math.max(1, Math.ceil(errors.total / ERROR_PAGE_SIZE)) : 1;

  if (!hasErrors) {
    return (
      <p className="mt-4 text-[13px] leading-5 text-ink-secondary">
        {run.status === 'running' ? 'This run is still in progress.' : 'No validation errors'}
      </p>
    );
  }
  return (
    <>
      {run.errorSummary ? (
        <p className="mt-4 text-[13px] leading-5 text-ink">{run.errorSummary}</p>
      ) : null}
      {current === null ? (
        <p role="status" className="mt-4 text-[13px] leading-5 text-ink-secondary">
          Loading errors…
        </p>
      ) : current === 'failed' ? (
        <div role="alert" className="mt-4 text-[13px] leading-5 text-danger">
          <p>The error details could not be loaded.</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => setAttempt((n) => n + 1)}
          >
            Try again
          </Button>
        </div>
      ) : current.errors.length === 0 ? (
        <p className="mt-4 text-[13px] leading-5 text-ink-secondary">No error records.</p>
      ) : (
        <>
          <ul className="mt-3 flex flex-col gap-2">
            {current.errors.map((error) => (
              <li key={error.id} className="rounded-md border border-line bg-subtle p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone="danger" className="break-all">
                    {error.errorCode}
                  </Badge>
                  <span className="break-all text-[12px] text-ink-secondary">
                    {error.recordRef ?? 'No record reference'}
                  </span>
                </div>
                <p className="mt-2 break-words text-[13px] leading-5 text-ink">{error.message}</p>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12px] text-ink-secondary">
              {current.total} {current.total === 1 ? 'error' : 'errors'}
              {pages > 1 ? ` · page ${page} of ${pages}` : ''}
            </p>
            {pages > 1 ? (
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                >
                  Previous errors
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= pages}
                  onClick={() => setPage(page + 1)}
                >
                  Next errors
                </Button>
              </div>
            ) : null}
          </div>
        </>
      )}
    </>
  );
}

function RunDetails({ run }: { run: ImportRunSummary }) {
  return (
    <Card className="mt-4 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 items-center justify-center rounded-md bg-brand-subtle text-brand"
        >
          <CircleAlert className="size-5" />
        </span>
        <h2 className="text-[16px] font-semibold leading-6 text-ink">
          Run details &middot; {run.code}
        </h2>
        <StatusBadge status={run.status} />
      </div>
      <div className="grid gap-x-8 xl:grid-cols-2">
        <RunFacts run={run} />
        <div className="min-w-0">
          {run.invalid > 0 ? (
            <h3 className="mt-4 text-[14px] font-semibold leading-5 text-ink">
              {formatNumber(run.invalid)} {run.invalid === 1 ? 'record' : 'records'} failed
              validation
            </h3>
          ) : null}
          <ErrorList run={run} />
        </div>
      </div>
    </Card>
  );
}

export function IngestionRunsTable({ runs, total }: { runs: ImportRunSummary[]; total: number }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const activeId =
    selectedId && runs.some((run) => run.id === selectedId) ? selectedId : defaultRunId(runs);
  const selected = runs.find((run) => run.id === activeId) ?? null;

  if (runs.length === 0) {
    return (
      <StateCard className="mt-4" icon={<Database className="size-6" />} title="No import runs yet">
        Choose Run import to fetch records from Europe PMC or ClinicalTrials.gov.
      </StateCard>
    );
  }

  const count = (label: string) =>
    cn(
      cardTable.cell,
      // On cards the three counts share one line: "90 fetched · 90 valid · 0 invalid".
      "max-lg:order-7 max-lg:font-medium max-lg:after:lowercase max-lg:after:content-['_'_attr(data-label)]",
      label !== 'Fetched' && "max-lg:before:content-['·_']",
    );

  return (
    <>
      <TableShell className={cn('mt-4', cardTable.shell)}>
        <Table role="table" className={cn('min-w-[760px] max-lg:min-w-0', cardTable.table)}>
          <caption className="sr-only">
            Import runs, newest first. Select a run ID to see its details and validation errors.
          </caption>
          <thead role="rowgroup" className={cardTable.head}>
            <tr role="row">
              {['Run ID', 'Source', 'Started', 'Fetched', 'Valid', 'Invalid', 'Status'].map(
                (label) => (
                  <Th key={label} role="columnheader">
                    {label}
                  </Th>
                ),
              )}
            </tr>
          </thead>
          <tbody role="rowgroup" className={cardTable.body}>
            {runs.map((run) => {
              const isSelected = run.id === activeId;
              return (
                <Tr
                  key={run.id}
                  role="row"
                  onClick={() => setSelectedId(run.id)}
                  className={cn(
                    'cursor-pointer',
                    cardTable.row,
                    // Two empty full-width items end the first and second line of a card.
                    "max-lg:flex max-lg:flex-wrap max-lg:gap-x-1 max-lg:gap-y-0.5 max-lg:before:order-3 max-lg:before:basis-full max-lg:before:content-[''] max-lg:after:order-6 max-lg:after:basis-full max-lg:after:content-['']",
                    isSelected && 'bg-brand-subtle max-lg:border-brand',
                  )}
                >
                  <Td
                    role="cell"
                    className={cn(
                      cardTable.cell,
                      cardTable.marker,
                      isSelected && cardTable.markerOn,
                      'max-lg:order-1 max-lg:grow',
                    )}
                  >
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`Show details of ${run.code}`}
                      onClick={() => setSelectedId(run.id)}
                      className={cn(
                        'min-h-9 whitespace-nowrap rounded-sm text-left font-semibold text-ink hover:underline',
                        cardTable.stretched,
                      )}
                    >
                      {run.code}
                    </button>
                  </Td>
                  <Td role="cell" className={cn(cardTable.cell, 'max-lg:order-4')}>
                    {run.source}
                  </Td>
                  <Td
                    role="cell"
                    className={cn(
                      cardTable.cell,
                      "text-ink-secondary max-lg:order-5 max-lg:before:content-['·_']",
                    )}
                  >
                    {formatDateTime(run.startedAt)}
                  </Td>
                  <Td role="cell" data-label="Fetched" className={count('Fetched')}>
                    {formatNumber(run.fetched)}
                  </Td>
                  <Td role="cell" data-label="Valid" className={count('Valid')}>
                    {formatNumber(run.valid)}
                  </Td>
                  <Td role="cell" data-label="Invalid" className={count('Invalid')}>
                    {formatNumber(run.invalid)}
                  </Td>
                  <Td role="cell" className={cn(cardTable.cell, 'max-lg:order-2')}>
                    <StatusBadge status={run.status} />
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      </TableShell>
      <p className="mt-3 text-[12px] leading-[18px] text-ink-secondary">
        {formatNumber(total)} {total === 1 ? 'run' : 'runs'} · Fetched = Valid + Invalid for each
        completed run
      </p>
      {selected ? <RunDetails key={selected.id} run={selected} /> : null}
    </>
  );
}
