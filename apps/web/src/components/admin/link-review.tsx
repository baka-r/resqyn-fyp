'use client';

import { useRef, useState } from 'react';
import type { LinkReviewItem } from '@resqyn/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Shield } from '@/components/ui/icons';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { ScreenHeading } from '@/components/shell/screen-heading';
import { backend, RequestError } from '@/lib/client-api';
import { decisionMessage, restoreItem, showingLabel, type Decision } from './link-decisions';

const itemKey = (item: LinkReviewItem) => `${item.kind}:${item.id}`;

export function LinkReview({
  initialItems,
  initialPending,
}: {
  initialItems: LinkReviewItem[];
  initialPending: number;
}) {
  const [items, setItems] = useState(initialItems);
  const [pending, setPending] = useState(initialPending);
  const [announcement, setAnnouncement] = useState('');
  const [error, setError] = useState<string | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  async function decide(item: LinkReviewItem, decision: Decision) {
    const index = items.findIndex((existing) => itemKey(existing) === itemKey(item));
    setError(null);
    setItems((list) => list.filter((existing) => itemKey(existing) !== itemKey(item)));
    setPending((count) => Math.max(0, count - 1));
    setAnnouncement(decisionMessage(decision, item));
    tableRef.current?.focus();
    try {
      await backend(`admin/links/${item.kind}/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        body: { decision },
      });
    } catch (caught) {
      setItems((list) => restoreItem(list, item, index));
      setPending((count) => count + 1);
      setAnnouncement('');
      setError(
        caught instanceof RequestError
          ? caught.message
          : 'The decision could not be saved. The link is back in the list.',
      );
    }
  }

  return (
    <>
      <ScreenHeading
        title="Link review"
        badge={
          <Badge tone="warning" className="py-[4px]">
            {pending} pending
          </Badge>
        }
      />
      <div className="mt-4 flex items-center gap-3 rounded-xl border border-line bg-subtle p-4">
        <Shield aria-hidden="true" className="size-6 shrink-0 text-ink" strokeWidth={1.75} />
        <p className="text-[14px] leading-[22px] text-ink">
          Uncertain links stay unpublished until reviewed.
        </p>
      </div>
      <p className="mt-[15px] text-[12px] leading-[18px] text-ink-secondary">
        Review the mapping basis against the source record before deciding.
      </p>
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-[13px] leading-5 text-danger">
          {error}
        </p>
      ) : null}
      <div ref={tableRef} tabIndex={-1} className="mt-4 outline-none">
        {items.length === 0 ? (
          <Card className="p-6">
            <h2 className="text-[18px] font-semibold leading-7 text-ink">No links need review</h2>
            <p className="mt-1 text-[13px] leading-5 text-ink-secondary">
              New uncertain links appear here after the next import.
            </p>
          </Card>
        ) : (
          <TableShell>
            <Table className="table-fixed">
              <caption className="sr-only">Links waiting for a decision</caption>
              <colgroup>
                <col className="w-[156px]" />
                <col className="w-[316px]" />
                <col className="w-[126px]" />
                <col className="w-[206px]" />
                <col className="w-[116px]" />
                <col />
              </colgroup>
              <thead>
                <tr>
                  <Th className="h-[47px]">Disease</Th>
                  <Th className="h-[47px]">Record title</Th>
                  <Th className="h-[47px]">Record type</Th>
                  <Th className="h-[47px]">Mapping basis</Th>
                  <Th className="h-[47px]">Status</Th>
                  <Th className="h-[47px]">Actions</Th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <Tr key={itemKey(item)}>
                    <Td className="py-4 text-[12px]">{item.disease.name}</Td>
                    <Td className="py-4">
                      <p className="truncate text-[14px] leading-[22px] text-ink">
                        {item.recordTitle}
                      </p>
                      <p className="mt-1 text-[12px] leading-[18px] text-ink-secondary">
                        {item.recordSubtitle}
                      </p>
                    </Td>
                    <Td className="py-4">
                      <div className="flex">
                        <Badge tone={item.kind === 'publication' ? 'info' : 'neutral'}>
                          {item.kind === 'publication' ? 'Publication' : 'Study'}
                        </Badge>
                      </div>
                    </Td>
                    <Td className="py-4 text-[12px] text-ink-secondary">{item.mappingBasis}</Td>
                    <Td className="py-4">
                      <div className="flex">
                        <Badge tone="warning">Pending</Badge>
                      </div>
                    </Td>
                    <Td className="py-4">
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-[12px]"
                          aria-label={`Approve link: ${item.disease.name}, ${item.recordTitle}`}
                          onClick={() => decide(item, 'approved')}
                        >
                          Approve
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-[12px]"
                          aria-label={`Reject link: ${item.disease.name}, ${item.recordTitle}`}
                          onClick={() => decide(item, 'rejected')}
                        >
                          Reject
                        </Button>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </TableShell>
        )}
      </div>
      <p className="mt-[15px] text-[12px] leading-[18px] text-ink-secondary">
        {showingLabel(items.length, pending)} &bull; No scores or confidence values are used.
      </p>
      <aside className="mt-4 rounded-xl border border-line bg-subtle px-6 pb-[22px] pt-[23px]">
        <h2 className="text-[14px] font-semibold leading-[22px] text-ink">
          Review before publishing
        </h2>
        <p className="mt-2 text-[12px] leading-[18px] text-ink-secondary">
          Check the disease, record type and mapping basis for each link. A matching term alone is
          not a clinical claim.
        </p>
      </aside>
    </>
  );
}
