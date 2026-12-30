'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Popover } from 'radix-ui';
import type { PublicationDetail, PublicationSummary } from '@resqyn/shared';
import { TextLevelBadge, textLevelLabel } from '@/components/records/badges';
import { cardTable } from '@/components/records/card-table';
import { IdentifierChip } from '@/components/records/identifier-chip';
import { buttonVariants } from '@/components/ui/button';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { backend } from '@/lib/client-api';
import { cn } from '@/lib/cn';
import { formatDate, formatPartialDate } from '@/lib/format';

/** Recent publications with a small detail popover per row (opened by the title button). */
export function RecentPublications({
  items,
  disease,
}: {
  items: PublicationSummary[];
  disease: string;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, PublicationDetail | 'error'>>({});

  async function open(id: string) {
    setOpenId(id);
    if (details[id]) return;
    try {
      const detail = await backend<PublicationDetail>(
        `/publications/${id}?disease=${encodeURIComponent(disease)}`,
      );
      setDetails((current) => ({ ...current, [id]: detail }));
    } catch {
      setDetails((current) => ({ ...current, [id]: 'error' }));
    }
  }

  return (
    <TableShell className={cardTable.shell}>
      <Table role="table" className={cn('min-w-[760px] max-lg:min-w-0', cardTable.table)}>
        <thead role="rowgroup" className={cardTable.head}>
          <tr role="row">
            <Th role="columnheader">Title</Th>
            <Th role="columnheader" className="w-[70px]">
              Year
            </Th>
            <Th role="columnheader" className="w-[150px]">
              Identifier
            </Th>
            <Th role="columnheader" className="w-[130px]">
              Source
            </Th>
            <Th role="columnheader" className="w-[112px] whitespace-nowrap">
              Text level
            </Th>
          </tr>
        </thead>
        <tbody role="rowgroup" className={cardTable.body}>
          {items.map((publication) => {
            const detail = details[publication.id];
            return (
              <Popover.Root
                key={publication.id}
                open={openId === publication.id}
                onOpenChange={(next) => setOpenId(next ? publication.id : null)}
              >
                <Popover.Anchor asChild>
                  <Tr role="row" className={cardTable.row}>
                    <Td
                      role="cell"
                      className={cn(
                        cardTable.cell,
                        'max-lg:order-1 max-lg:col-span-2 max-lg:text-[14px] max-lg:font-semibold',
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => open(publication.id)}
                        aria-haspopup="dialog"
                        className={cn('text-left font-medium hover:underline', cardTable.stretched)}
                      >
                        {publication.title}
                      </button>
                    </Td>
                    <Td role="cell" className={cn(cardTable.cell, 'max-lg:hidden')}>
                      {publication.year ?? 'Not reported'}
                    </Td>
                    <Td
                      role="cell"
                      className={cn(cardTable.cell, 'max-lg:order-2 max-lg:text-[12px]')}
                    >
                      {publication.identifier
                        ? `${publication.identifier.label} ${publication.identifier.value}`
                        : 'Not reported'}
                      {publication.year ? (
                        <span className="lg:hidden"> · {publication.year}</span>
                      ) : null}
                    </Td>
                    <Td role="cell" className={cn(cardTable.cell, 'max-lg:hidden')}>
                      {publication.source}
                    </Td>
                    <Td
                      role="cell"
                      className={cn(cardTable.cell, 'max-lg:order-3 max-lg:justify-self-end')}
                    >
                      <TextLevelBadge level={publication.textLevel} />
                    </Td>
                  </Tr>
                </Popover.Anchor>
                <Popover.Portal>
                  <Popover.Content
                    side="bottom"
                    align="end"
                    sideOffset={6}
                    collisionPadding={16}
                    className="z-20 w-[320px] rounded-xl border border-line bg-surface p-4 shadow-[0_8px_24px_rgba(15,15,20,0.12)]"
                  >
                    <h3 className="text-[15px] font-semibold leading-5 text-ink">
                      {publication.title}
                    </h3>
                    {detail === undefined ? (
                      <p role="status" className="mt-3 text-[13px] text-ink-secondary">
                        Loading details…
                      </p>
                    ) : detail === 'error' ? (
                      <p role="alert" className="mt-3 text-[13px] text-danger">
                        Details could not be loaded.
                      </p>
                    ) : (
                      <>
                        <dl className="mt-3 flex flex-col gap-3 text-[13px] leading-4">
                          {[
                            ['Source', detail.source],
                            [
                              'Published',
                              detail.publishedOn
                                ? `${formatPartialDate(detail.publishedOn, detail.datePrecision)}${detail.datePrecision ? ` (${detail.datePrecision} precision)` : ''}`
                                : 'Not reported',
                            ],
                            ['Text available', textLevelLabel(detail.textLevel)],
                            ['Retrieved', formatDate(detail.retrievedAt)],
                          ].map(([label, value]) => (
                            <div key={label} className="flex justify-between gap-3">
                              <dt className="text-ink-secondary">{label}</dt>
                              <dd className="text-right text-ink">{value}</dd>
                            </div>
                          ))}
                        </dl>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {detail.identifiers.slice(0, 2).map((id) => (
                            <IdentifierChip
                              key={`${id.type}-${id.value}`}
                              label={id.label}
                              value={id.value}
                              url={id.url}
                            />
                          ))}
                        </div>
                        {detail.sourceUrl ? (
                          <a
                            href={detail.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={cn(buttonVariants({ size: 'lg' }), 'mt-3 w-full')}
                          >
                            Open original source
                          </a>
                        ) : (
                          <p className="mt-3 text-[12.5px] text-ink-secondary">
                            Original source link unavailable.
                          </p>
                        )}
                        <Link
                          href={`/publications?disease=${encodeURIComponent(disease)}&selected=${detail.id}`}
                          className="mt-3 block text-center text-[13px] text-brand underline"
                        >
                          View full record
                        </Link>
                      </>
                    )}
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>
            );
          })}
        </tbody>
      </Table>
    </TableShell>
  );
}
