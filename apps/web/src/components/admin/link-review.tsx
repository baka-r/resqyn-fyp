'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { LinkReviewItem, LinkReviewPage } from '@resqyn/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cardTable } from '@/components/records/card-table';
import { ExternalLink, Inbox, Info } from '@/components/ui/icons';
import { StateCard } from '@/components/ui/state';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { Toast } from '@/components/ui/toast';
import { PageHeader } from '@/components/shell/page';
import { backend, RequestError } from '@/lib/client-api';
import { cn } from '@/lib/cn';
import { formatDateTime, formatNumber } from '@/lib/format';
import { decisionMessage, seenState, showingLabel, type Decision } from './link-decisions';

const itemKey = (item: LinkReviewItem) => `${item.kind}:${item.id}`;

const STATE = {
  pending: { label: 'Pending', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
} as const;

export function LinkReview({ data, view }: { data: LinkReviewPage; view: 'pending' | 'reviewed' }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  async function decide(item: LinkReviewItem, decision: Decision) {
    setBusy(itemKey(item));
    setMessage(null);
    try {
      await backend(`admin/links/${item.kind}/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        body: { decision, expected: seenState(item.status) },
      });
      setMessage({ tone: 'ok', text: decisionMessage(decision, item) });
    } catch (caught) {
      setMessage({
        tone: 'error',
        text:
          caught instanceof RequestError
            ? caught.message
            : 'The decision could not be saved. The link is unchanged.',
      });
    } finally {
      // The list always comes from the server, after a success and after a conflict alike.
      router.refresh();
      setBusy(null);
    }
  }

  const reviewed = view === 'reviewed';
  return (
    <>
      <PageHeader
        title="Link review"
        mobileHeading={false}
        badge={<Badge tone="warning">{formatNumber(data.pending)} pending</Badge>}
        description={
          <span className="max-md:hidden">
            Check the mapping basis against the source record before deciding.
          </span>
        }
      />
      <nav aria-label="Review lists" className="mt-3 flex gap-6 border-b border-line">
        {(
          [
            ['pending', '/admin/link-review', 'Waiting for review'],
            ['reviewed', '/admin/link-review?status=reviewed', 'Reviewed'],
          ] as const
        ).map(([key, href, label]) => (
          <Link
            key={key}
            href={href}
            aria-current={view === key ? 'page' : undefined}
            className={cn(
              '-mb-px flex min-h-11 items-center border-b-2 px-1 text-[13.5px] font-semibold leading-5',
              view === key
                ? 'border-brand text-ink'
                : 'border-transparent text-ink-secondary hover:text-ink',
            )}
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className="mt-4 flex items-center gap-3 rounded-xl bg-info-bg p-4 text-info">
        <Info aria-hidden="true" className="size-5 shrink-0" />
        <p className="text-[13.5px] leading-5">Uncertain links stay unpublished until reviewed.</p>
      </div>
      {message?.tone === 'error' ? (
        <p role="alert" className="mt-3 rounded-md bg-danger-bg px-3 py-2 text-[13px] text-danger">
          {message.text}
        </p>
      ) : null}
      <div className="mt-4">
        {data.items.length === 0 ? (
          <StateCard
            icon={<Inbox className="size-6" />}
            title={
              data.total > 0
                ? 'Nothing on this page'
                : reviewed
                  ? 'No links have been reviewed yet'
                  : 'No links need review'
            }
          >
            {data.total > 0
              ? 'Go back to an earlier page.'
              : reviewed
                ? 'Decisions you and other administrators make appear here.'
                : 'New uncertain links appear here after the next import.'}
          </StateCard>
        ) : (
          <TableShell className={cardTable.shell}>
            <Table role="table" className={cn('min-w-[780px] max-lg:min-w-0', cardTable.table)}>
              <caption className="sr-only">
                {reviewed
                  ? 'Reviewed links, newest decision first'
                  : 'Links waiting for a decision'}
              </caption>
              <thead role="rowgroup" className={cardTable.head}>
                <tr role="row">
                  <Th role="columnheader" className="w-[140px]">
                    Disease
                  </Th>
                  <Th role="columnheader">Record</Th>
                  <Th role="columnheader" className="w-[116px]">
                    Type
                  </Th>
                  <Th role="columnheader" className="w-[160px]">
                    Mapping basis
                  </Th>
                  <Th role="columnheader" className={reviewed ? 'w-[240px]' : 'w-[212px]'}>
                    {reviewed ? 'Status and decision' : 'Decision'}
                  </Th>
                </tr>
              </thead>
              <tbody role="rowgroup" className={cardTable.body}>
                {data.items.map((item) => {
                  const state = seenState(item.status);
                  const name = `${item.disease.name}, ${item.recordTitle}`;
                  return (
                    <Tr key={itemKey(item)} role="row" className={cardTable.row}>
                      <Td
                        role="cell"
                        className={cn(cardTable.cell, 'font-semibold max-lg:order-1')}
                      >
                        {item.disease.name}
                      </Td>
                      <Td
                        role="cell"
                        className={cn(cardTable.cell, 'max-lg:order-3 max-lg:col-span-2')}
                      >
                        <p className="line-clamp-3 text-[14px] font-medium leading-5 text-ink">
                          {item.recordTitle}
                        </p>
                        <p className="mt-1 text-[12px] leading-[18px] text-ink-secondary">
                          {item.recordSubtitle || 'No identifier'}
                          {item.sourceUrl ? (
                            <>
                              {' · '}
                              <a
                                href={item.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Source record of ${item.recordTitle} (opens in a new tab)`}
                                className="inline-flex min-h-6 items-center gap-1 font-semibold text-brand underline"
                              >
                                Source record
                                <ExternalLink aria-hidden="true" className="size-3" />
                              </a>
                            </>
                          ) : (
                            ' · Source link unavailable'
                          )}
                        </p>
                      </Td>
                      <Td
                        role="cell"
                        className={cn(cardTable.cell, 'max-lg:order-2 max-lg:justify-self-end')}
                      >
                        <Badge tone={item.kind === 'publication' ? 'info' : 'neutral'}>
                          {item.kind === 'publication' ? 'Publication' : 'Study'}
                        </Badge>
                      </Td>
                      <Td
                        role="cell"
                        data-label="Mapping basis: "
                        className={cn(
                          cardTable.cell,
                          'text-ink-secondary max-lg:order-4 max-lg:col-span-2 max-lg:before:content-[attr(data-label)]',
                        )}
                      >
                        {item.mappingBasis}
                      </Td>
                      <Td
                        role="cell"
                        className={cn(cardTable.cell, 'max-lg:order-5 max-lg:col-span-2')}
                      >
                        {reviewed ? (
                          <div className="mb-2">
                            <Badge tone={STATE[state].tone}>{STATE[state].label}</Badge>
                            <p className="mt-1 text-[12px] leading-[18px] text-ink-secondary">
                              {item.reviewedBy ?? 'Unknown reviewer'},{' '}
                              {formatDateTime(item.reviewedAt)}
                            </p>
                          </div>
                        ) : null}
                        <div className="flex items-center gap-2 max-lg:grid max-lg:grid-cols-2">
                          {state !== 'approved' ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="max-lg:border-action max-lg:bg-action max-lg:text-white"
                              disabled={busy !== null}
                              aria-label={`Approve link: ${name}`}
                              onClick={() => void decide(item, 'approved')}
                            >
                              Approve
                            </Button>
                          ) : null}
                          {state !== 'rejected' ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-danger max-lg:border max-lg:border-line"
                              disabled={busy !== null}
                              aria-label={`Reject link: ${name}`}
                              onClick={() => void decide(item, 'rejected')}
                            >
                              Reject
                            </Button>
                          ) : null}
                        </div>
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          </TableShell>
        )}
      </div>
      <p className="mt-3 text-[12px] leading-[18px] text-ink-secondary">
        {showingLabel(data.items.length, data.total, view)} · No scores or confidence values are
        used.
      </p>
      <Toast
        message={message?.tone === 'ok' ? message.text : null}
        action={
          reviewed ? undefined : (
            <Link
              href="/admin/link-review?status=reviewed"
              className="flex min-h-10 shrink-0 items-center rounded-md px-3 font-semibold hover:bg-white/10"
            >
              View
            </Link>
          )
        }
        onDismiss={() => setMessage(null)}
      />
    </>
  );
}
