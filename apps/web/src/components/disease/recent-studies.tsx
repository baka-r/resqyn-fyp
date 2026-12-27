import Link from 'next/link';
import type { StudySummary } from '@resqyn/shared';
import { PhaseBadge, StatusBadge } from '@/components/records/badges';
import { ExternalLink } from '@/components/ui/icons';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';

/** Recently started studies of a disease, each with its record page and its original source. */
export function RecentStudies({ items, disease }: { items: StudySummary[]; disease: string }) {
  return (
    <TableShell>
      <Table className="min-w-[720px]">
        <caption className="sr-only">Studies linked to this topic, newest start date first</caption>
        <thead>
          <tr>
            <Th className="w-[130px]">NCT ID</Th>
            <Th>Title</Th>
            <Th className="w-[110px]">Phase</Th>
            <Th className="w-[140px]">Status</Th>
            <Th className="w-[190px]">Original source</Th>
          </tr>
        </thead>
        <tbody>
          {items.map((study) => (
            <Tr key={study.id}>
              <Td>
                <Link
                  href={`/studies?disease=${encodeURIComponent(disease)}&selected=${study.id}`}
                  className="font-medium text-brand hover:underline"
                >
                  {study.nctId}
                </Link>
              </Td>
              <Td>{study.title}</Td>
              <Td>
                <PhaseBadge phase={study.phase} />
              </Td>
              <Td>
                <StatusBadge status={study.status} />
              </Td>
              <Td>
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
