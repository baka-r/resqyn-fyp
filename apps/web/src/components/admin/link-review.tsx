'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { LinkReviewItem, LinkReviewPage } from '@resqyn/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ExternalLink, Shield } from '@/components/ui/icons';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { ScreenHeading } from '@/components/shell/screen-heading';
import { backend, RequestError } from '@/lib/client-api';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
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
      <ScreenHeading
        title="Link review"
        badge={
          <Badge tone="warning" className="py-[4px]">
            {data.pending} pending
          </Badge>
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
              '-mb-px border-b-2 px-1 pb-[9px] pt-1 text-[13px] font-medium leading-5',
              view === key
                ? 'border-ink text-ink'
                : 'border-transparent text-ink-secondary hover:text-ink',
            )}
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className="mt-4 flex items-center gap-3 rounded-xl border border-line bg-subtle p-4">
        <Shield aria-hidden="true" className="size-6 shrink-0 text-ink" strokeWidth={1.75} />
        <p className="text-[14px] leading-[22px] text-ink">
          Uncertain links stay unpublished until reviewed.
        </p>
      </div>
      <p className="mt-[15px] text-[12px] leading-[18px] text-ink-secondary">
        Review the mapping basis against the source record before deciding.
      </p>
      <div role="status" aria-live="polite">
        {message?.tone === 'ok' ? (
          <p className="mt-3 rounded-[10px] bg-success-bg px-3 py-2 text-[13px] leading-5 text-success">
            {message.text}
          </p>
        ) : null}
      </div>
      {message?.tone === 'error' ? (
        <p
          role="alert"
          className="mt-3 rounded-[10px] bg-danger-bg px-3 py-2 text-[13px] leading-5 text-danger"
        >
          {message.text}
        </p>
      ) : null}
      <div className="mt-4">
        {data.items.length === 0 ? (
          <Card className="p-6">
            <h2 className="text-[18px] font-semibold leading-7 text-ink">
              {data.total > 0
                ? 'Nothing on this page'
                : reviewed
                  ? 'No links have been reviewed yet'
                  : 'No links need review'}
            </h2>
            <p className="mt-1 text-[13px] leading-5 text-ink-secondary">
              {data.total > 0
                ? 'Go back to an earlier page.'
                : reviewed
                  ? 'Decisions you and other administrators make appear here.'
                  : 'New uncertain links appear here after the next import.'}
            </p>
          </Card>
        ) : (
          <TableShell>
            <Table className="min-w-[960px] table-fixed">
              <caption className="sr-only">
                {reviewed
                  ? 'Reviewed links, newest decision first'
                  : 'Links waiting for a decision'}
              </caption>
              <colgroup>
                <col className="w-[140px]" />
                <col />
                <col className="w-[116px]" />
                <col className="w-[190px]" />
                <col className={reviewed ? 'w-[180px]' : 'w-[100px]'} />
                <col className="w-[180px]" />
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
                {data.items.map((item) => {
                  const state = seenState(item.status);
                  const name = `${item.disease.name}, ${item.recordTitle}`;
                  return (
                    <Tr key={itemKey(item)}>
                      <Td className="py-4 text-[12px]">{item.disease.name}</Td>
                      <Td className="py-4">
                        <p className="line-clamp-2 text-[14px] leading-[22px] text-ink">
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
                                className="inline-flex items-center gap-1 text-brand underline"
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
                      <Td className="py-4">
                        <Badge tone={item.kind === 'publication' ? 'info' : 'neutral'}>
                          {item.kind === 'publication' ? 'Publication' : 'Study'}
                        </Badge>
                      </Td>
                      <Td className="py-4 text-[12px] text-ink-secondary">{item.mappingBasis}</Td>
                      <Td className="py-4">
                        <Badge tone={STATE[state].tone}>{STATE[state].label}</Badge>
                        {reviewed ? (
                          <p className="mt-1 text-[12px] leading-[18px] text-ink-secondary">
                            {item.reviewedBy ?? 'Unknown reviewer'},{' '}
                            {formatDateTime(item.reviewedAt)}
                          </p>
                        ) : null}
                      </Td>
                      <Td className="py-4">
                        <div className="flex items-center gap-2">
                          {state !== 'approved' ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-[12px]"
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
                              className="text-[12px]"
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
      <p className="mt-[15px] text-[12px] leading-[18px] text-ink-secondary">
        {showingLabel(data.items.length, data.total, view)} &bull; No scores or confidence values
        are used.
      </p>
    </>
  );
}
