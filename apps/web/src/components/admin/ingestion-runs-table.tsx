'use client';

import { Fragment, useEffect, useState } from 'react';
import type { ImportRunError, ImportRunSummary } from '@resqyn/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CircleAlert } from '@/components/ui/icons';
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

const detailGrid = 'grid grid-cols-[160px_minmax(0,1fr)] gap-y-[10px] text-[12px] leading-6';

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
          {current.errors.map((error) => (
            <dl key={error.id} className={cn('mt-4 border-t border-line pt-4', detailGrid)}>
              <dt className="text-ink-secondary">Error code</dt>
              <dd className="text-ink">{error.errorCode}</dd>
              <dt className="text-ink-secondary">Record reference</dt>
              <dd className="break-all text-ink">{error.recordRef ?? 'Not reported'}</dd>
              <dt className="text-ink-secondary">Message</dt>
              <dd className="text-ink">{error.message}</dd>
            </dl>
          ))}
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
    <Card className="mt-4 p-6">
      <div className="flex flex-wrap items-center gap-3">
        <CircleAlert aria-hidden="true" className="size-6 text-ink" strokeWidth={1.75} />
        <h2 className="text-[18px] font-semibold leading-7 text-ink">
          Run details &middot; {run.code}
        </h2>
        <StatusBadge status={run.status} />
      </div>
      <RunFacts run={run} />
      <ErrorList run={run} />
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
      <Card className="mt-6 p-6">
        <h2 className="text-[18px] font-semibold leading-7 text-ink">No import runs yet</h2>
        <p className="mt-1 text-[13px] leading-5 text-ink-secondary">
          Choose Run import to fetch records from Europe PMC or ClinicalTrials.gov.
        </p>
      </Card>
    );
  }

  return (
    <>
      <TableShell className="mt-4">
        <Table className="min-w-[900px] table-fixed">
          <caption className="sr-only">
            Import runs, newest first. Select a run ID to see its details and validation errors.
          </caption>
          <colgroup>
            <col className="w-[164px]" />
            <col className="w-[226px]" />
            <col className="w-[238px]" />
            <col className="w-[122px]" />
            <col className="w-[122px]" />
            <col className="w-[122px]" />
            <col />
          </colgroup>
          <thead>
            <tr>
              <Th className="h-[47px]">Run ID</Th>
              <Th className="h-[47px]">Source</Th>
              <Th className="h-[47px]">Started</Th>
              <Th className="h-[47px]">Fetched</Th>
              <Th className="h-[47px]">Valid</Th>
              <Th className="h-[47px]">Invalid</Th>
              <Th className="h-[47px]">Status</Th>
            </tr>
          </thead>
          <tbody>
            {runs.map((run) => {
              const isSelected = run.id === activeId;
              return (
                <Tr
                  key={run.id}
                  aria-selected={isSelected}
                  onClick={() => setSelectedId(run.id)}
                  className={cn('cursor-pointer', isSelected && 'bg-subtle')}
                >
                  <Td className="py-[17px]">
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`Show details of ${run.code}`}
                      onClick={() => setSelectedId(run.id)}
                      className="rounded text-left text-[12px] text-ink"
                    >
                      {run.code}
                    </button>
                  </Td>
                  <Td className="py-[17px] text-[12px]">{run.source}</Td>
                  <Td className="py-[17px] text-[12px] text-ink-secondary">
                    {formatDateTime(run.startedAt)}
                  </Td>
                  <Td className="py-[17px] text-[12px]">{formatNumber(run.fetched)}</Td>
                  <Td className="py-[17px] text-[12px]">{formatNumber(run.valid)}</Td>
                  <Td className="py-[17px] text-[12px]">{formatNumber(run.invalid)}</Td>
                  <Td className="py-[17px]">
                    <div className="flex">
                      <StatusBadge status={run.status} />
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      </TableShell>
      <p className="mt-[15px] text-[12px] leading-[18px] text-ink-secondary">
        {total} {total === 1 ? 'run' : 'runs'} &bull; Fetched = Valid + Invalid for each completed
        run
      </p>
      {selected ? <RunDetails key={selected.id} run={selected} /> : null}
    </>
  );
}
