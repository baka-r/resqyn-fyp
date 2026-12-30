import Link from 'next/link';
import type { StudySummary } from '@resqyn/shared';
import { PhaseBadge, StatusBadge } from '@/components/records/badges';
import { cardTable } from '@/components/records/card-table';
import { ExternalLink } from '@/components/ui/icons';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { cn } from '@/lib/cn';

/** Recently started studies of a disease, each with its record page and its original source. */
export function RecentStudies({ items, disease }: { items: StudySummary[]; disease: string }) {
  return (
    <TableShell className={cardTable.shell}>
      <Table role="table" className={cn('min-w-[720px] max-lg:min-w-0', cardTable.table)}>
        <caption className="sr-only">Studies linked to this topic, newest start date first</caption>
        <thead role="rowgroup" className={cardTable.head}>
          <tr role="row">
            <Th role="columnheader" className="w-[130px]">
              NCT ID
            </Th>
            <Th role="columnheader">Title</Th>
            <Th role="columnheader" className="w-[110px]">
              Phase
            </Th>
            <Th role="columnheader" className="w-[140px]">
              Status
            </Th>
            <Th role="columnheader" className="w-[190px]">
              Original source
            </Th>
          </tr>
        </thead>
        <tbody role="rowgroup" className={cardTable.body}>
          {items.map((study) => (
            <Tr key={study.id} role="row" className={cardTable.row}>
              <Td role="cell" className={cn(cardTable.cell, 'max-lg:order-2 max-lg:col-span-2')}>
                <Link
                  href={`/studies?disease=${encodeURIComponent(disease)}&selected=${study.id}`}
                  className="font-medium text-brand hover:underline"
                >
                  {study.nctId}
                </Link>
              </Td>
              <Td
                role="cell"
                className={cn(
                  cardTable.cell,
                  'max-lg:order-1 max-lg:col-span-2 max-lg:text-[15px] max-lg:font-semibold',
                )}
              >
                {study.title}
              </Td>
              <Td role="cell" className={cn(cardTable.cell, 'max-lg:order-4')}>
                <PhaseBadge phase={study.phase} />
              </Td>
              <Td role="cell" className={cn(cardTable.cell, 'max-lg:order-3')}>
                <StatusBadge status={study.status} />
              </Td>
              <Td role="cell" className={cn(cardTable.cell, 'max-lg:order-5 max-lg:col-span-2')}>
                {study.sourceUrl ? (
                  <a
                    href={study.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${study.source} record ${study.nctId} (opens in a new tab)`}
                    className="inline-flex items-center gap-1 text-brand underline"
                  >
                    {study.source}
                    <ExternalLink aria-hidden="true" className="size-3" />
                  </a>
                ) : (
                  'Source link unavailable'
                )}
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </TableShell>
  );
}
