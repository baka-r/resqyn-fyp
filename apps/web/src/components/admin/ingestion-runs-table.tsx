'use client';

import { useEffect, useState } from 'react';
import type { ImportRunError, ImportRunSummary } from '@resqyn/shared';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { CircleAlert } from '@/components/ui/icons';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { backend } from '@/lib/client-api';
import { cn } from '@/lib/cn';
import { formatDateTime, formatNumber } from '@/lib/format';
import { defaultRunId, moreErrorsLabel, RUN_STATUS, SHOWN_ERRORS } from './run-status';

interface RunErrors {
  total: number;
  errors: ImportRunError[];
}

function StatusBadge({ status }: { status: ImportRunSummary['status'] }) {
  const meta = RUN_STATUS[status];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

function ErrorDetails({ run }: { run: ImportRunSummary }) {
  const [loaded, setLoaded] = useState<{ id: string; data: RunErrors | 'failed' } | null>(null);
  const hasErrors = run.invalid > 0 || run.status === 'failed';

  useEffect(() => {
    if (!hasErrors) return;
    let cancelled = false;
    backend<RunErrors>(`admin/import-runs/${run.id}/errors`)
      .then((data) => {
        if (!cancelled) setLoaded({ id: run.id, data });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ id: run.id, data: 'failed' });
      });
    return () => {
      cancelled = true;
    };
  }, [run.id, hasErrors]);

  const current = loaded?.id === run.id ? loaded.data : null;
  const errors = current && current !== 'failed' ? current : null;
  const shown = errors?.errors.slice(0, SHOWN_ERRORS) ?? [];
  const more = errors ? moreErrorsLabel(errors.total, shown.length) : null;

  return (
    <Card className="mt-4 p-6" aria-live="polite">
      <div className="flex items-center gap-3">
        <CircleAlert aria-hidden="true" className="size-6 text-ink" strokeWidth={1.75} />
        <h2 className="text-[18px] font-semibold leading-7 text-ink">
          Error details &middot; {run.code}
        </h2>
        <StatusBadge status={run.status} />
      </div>
      {!hasErrors ? (
        <p className="mt-4 text-[13px] leading-5 text-ink-secondary">
          {run.status === 'running' ? 'This run is still in progress.' : 'No validation errors'}
        </p>
      ) : current === null ? (
        <p className="mt-4 text-[13px] leading-5 text-ink-secondary">Loading errors…</p>
      ) : current === 'failed' ? (
        <p role="alert" className="mt-4 text-[13px] leading-5 text-danger">
          The error details could not be loaded.
        </p>
      ) : (
        <>
          {shown.map((error, index) => (
            <dl
              key={error.id}
              className={cn(
                'mt-[11px] grid grid-cols-[160px_minmax(0,1fr)] gap-y-[10px] text-[12px] leading-6',
                index > 0 && 'border-t border-line pt-4',
              )}
            >
              <dt className="text-ink-secondary">Error code</dt>
              <dd className="text-ink">{error.errorCode}</dd>
              <dt className="text-ink-secondary">Record reference</dt>
              <dd className="text-ink">{error.recordRef ?? 'Not reported'}</dd>
              <dt className="text-ink-secondary">Message</dt>
              <dd className="text-ink">{error.message}</dd>
            </dl>
          ))}
          {shown.length === 0 && run.errorSummary ? (
            <dl className="mt-4 grid grid-cols-[160px_minmax(0,1fr)] text-[12px] leading-6">
              <dt className="text-ink-secondary">Summary</dt>
              <dd className="text-ink">{run.errorSummary}</dd>
            </dl>
          ) : null}
          {shown.length === 0 && !run.errorSummary ? (
            <p className="mt-4 text-[13px] leading-5 text-ink-secondary">No error records.</p>
          ) : null}
          {shown.length > 0 && run.status === 'failed' && run.errorSummary ? (
            <p className="mt-4 text-[12px] leading-[18px] text-ink-secondary">{run.errorSummary}</p>
          ) : null}
          {more ? (
            <p className="mt-4 text-[12px] leading-[18px] text-ink-secondary">{more}</p>
          ) : null}
        </>
      )}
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
        <Table className="table-fixed">
          <caption className="sr-only">
            Import runs, newest first. Select a run ID to see its validation errors.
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
                      aria-label={`Show errors of ${run.code}`}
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
        {total > runs.length ? ` • Showing the latest ${runs.length}` : ''}
      </p>
      {selected ? <ErrorDetails run={selected} /> : null}
    </>
  );
}
