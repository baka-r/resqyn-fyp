import type { DiseaseCoverage } from '@resqyn/shared';
import { factTable } from '@/components/records/card-table';
import { StatusNote } from '@/components/shell/status-note';
import { Badge } from '@/components/ui/badge';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { formatDate, formatNumber } from '@/lib/format';

const KIND_LABEL = {
  not_reported: 'Not reported by the source',
  not_applicable: 'Not applicable',
  unavailable: 'Unavailable',
} as const;

const KIND_TONE = {
  not_reported: 'warning',
  not_applicable: 'info',
  unavailable: 'neutral',
} as const;

const day = (value: string | null) => formatDate(value);

/** What the published dataset holds for this disease, and what it lacks (PB-26). */
export function CoveragePanel({ coverage }: { coverage: DiseaseCoverage }) {
  const { outcome, datasetVersion, totals, sources, missing } = coverage;
  if (outcome === 'not_in_pilot') {
    return (
      <StatusNote title="This topic is not in the pilot" tone="info">
        That does not mean research on it does not exist.
      </StatusNote>
    );
  }
  if (outcome === 'dataset_unavailable' || !datasetVersion) {
    return (
      <StatusNote title="Dataset unavailable" tone="warning">
        No dataset has been published yet, so coverage cannot be shown. This does not mean there is
        no research on the topic.
      </StatusNote>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[13px] leading-5 text-ink">
        Dataset {datasetVersion.label}, published {day(datasetVersion.publishedAt)}:{' '}
        {formatNumber(totals.publications)} publications and {formatNumber(totals.studies)}{' '}
        registered studies are linked to this topic.
      </p>
      {outcome === 'no_evidence' ? (
        <StatusNote title="No published linked evidence">
          Dataset {datasetVersion.label} holds no approved publication or study for this topic.
          Sources and record fields are therefore missing. Records waiting for review are not shown.
        </StatusNote>
      ) : (
        <>
          <TableShell className={factTable.shell}>
            <Table role="table" className={cn('min-w-[640px]', factTable.table)}>
              <caption className="sr-only">Coverage by source</caption>
              <thead role="rowgroup" className={factTable.head}>
                <tr role="row">
                  <Th role="columnheader">Source</Th>
                  <Th role="columnheader">Publications</Th>
                  <Th role="columnheader">Studies</Th>
                  <Th role="columnheader">Retrieved</Th>
                  <Th role="columnheader">Source last revised</Th>
                </tr>
              </thead>
              <tbody role="rowgroup" className={factTable.body}>
                {sources.map((source) => (
                  <Tr key={source.code} role="row" className={factTable.row}>
                    <Td role="cell" data-label="Source" className={factTable.cell}>
                      {source.name}
                    </Td>
                    <Td role="cell" data-label="Publications" className={factTable.cell}>
                      {formatNumber(source.publications)}
                    </Td>
                    <Td role="cell" data-label="Studies" className={factTable.cell}>
                      {formatNumber(source.studies)}
                    </Td>
                    <Td role="cell" data-label="Retrieved" className={factTable.cell}>
                      {day(source.retrievedFrom) === day(source.retrievedTo)
                        ? day(source.retrievedTo)
                        : `${day(source.retrievedFrom)} to ${day(source.retrievedTo)}`}
                    </Td>
                    <Td role="cell" data-label="Source last revised" className={factTable.cell}>
                      {day(source.sourceUpdatedTo)}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </TableShell>
          <TableShell className={factTable.shell}>
            <Table role="table" className={cn('min-w-[520px]', factTable.table)}>
              <caption className="sr-only">Missing and non-applicable fields</caption>
              <thead role="rowgroup" className={factTable.head}>
                <tr role="row">
                  <Th role="columnheader">Field</Th>
                  <Th role="columnheader">Record type</Th>
                  <Th role="columnheader">Why</Th>
                  <Th role="columnheader">Records</Th>
                </tr>
              </thead>
              <tbody role="rowgroup" className={factTable.body}>
                {missing.map((gap) => (
                  <Tr key={`${gap.recordType}-${gap.key}`} role="row" className={factTable.row}>
                    <Td role="cell" data-label="Field" className={factTable.cell}>
                      {gap.label}
                    </Td>
                    <Td role="cell" data-label="Record type" className={factTable.cell}>
                      {gap.recordType === 'publication' ? 'Publication' : 'Study'}
                    </Td>
                    <Td role="cell" data-label="Why" className={factTable.cell}>
                      <Badge tone={KIND_TONE[gap.kind]}>{KIND_LABEL[gap.kind]}</Badge>
                    </Td>
                    <Td role="cell" data-label="Records" className={factTable.cell}>
                      {formatNumber(gap.count)}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            {missing.length === 0 ? (
              <p className="px-4 py-4 text-[13px] text-ink-secondary">
                Every counted field is filled in for these records.
              </p>
            ) : null}
          </TableShell>
        </>
      )}
      <p className="text-[12.5px] leading-[18px] text-ink-secondary">
        Counts include published records whose link to this topic has been approved. Coverage
        describes the pilot dataset only, not all research on the disease.
      </p>
    </div>
  );
}
