'use client';

import type { StudyDetail } from '@resqyn/shared';
import { StatusBadge } from '@/components/records/badges';
import { DetailPanel, DetailRows } from '@/components/records/detail-panel';
import { IdentifierChip } from '@/components/records/identifier-chip';
import { SaveToWorkspaceButton } from '@/components/records/save-button';
import { buttonVariants } from '@/components/ui/button';
import { ExternalLink } from '@/components/ui/icons';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/cn';
import { formatDate, formatPartialDate } from '@/lib/format';

export function StudyDetailPanel({
  study: s,
  full = false,
  className,
}: {
  study: StudyDetail;
  /** The record view: more room, so the title is larger. */
  full?: boolean;
  className?: string;
}) {
  const actions = (
    <div className={cn('mt-4 flex flex-col gap-2', full && 'sm:flex-row sm:items-start')}>
      {s.sourceUrl ? (
        <a
          href={s.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants({ size: 'lg' }),
            'h-auto min-h-11 whitespace-normal py-2 text-center',
            full ? 'sm:flex-1' : 'w-full',
          )}
        >
          <ExternalLink aria-hidden="true" className="size-4 shrink-0" />
          Open original ClinicalTrials.gov record
        </a>
      ) : (
        <p className="text-[13px] leading-5 text-ink-secondary">
          Original source link unavailable.
        </p>
      )}
      <div className={cn(full && 'sm:flex-1')}>
        <SaveToWorkspaceButton kind="study" recordId={s.id} initiallySaved={s.saved} />
      </div>
    </div>
  );

  return (
    <DetailPanel
      kicker="Study detail"
      badge={<StatusBadge status={s.status} />}
      className={className}
    >
      <h2
        className={cn(
          'mt-3 font-semibold text-ink',
          full ? 'text-[20px] leading-7' : 'text-[17px] leading-6',
        )}
      >
        {s.title}
      </h2>
      {/* Beside the list the actions come first, so they are on screen without scrolling. */}
      {full ? null : actions}
      <Tabs defaultValue="overview" className="mt-3">
        <TabsList className="gap-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="identifiers">Identifiers</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <div className="mt-3">
            <IdentifierChip label="" value={s.nctId} url={s.sourceUrl} />
          </div>
          <DetailRows
            compact={!full}
            rows={[
              { label: 'Source', value: s.source },
              { label: 'Study type', value: s.type.label },
              { label: 'Phase', value: s.phase.label },
              { label: 'Start date', value: formatPartialDate(s.startOn, s.startPrecision) },
              {
                label: 'Completion date',
                value: formatPartialDate(s.completionOn, s.completionPrecision),
              },
              { label: 'Last updated', value: formatDate(s.lastUpdatedOn) },
            ]}
          />
        </TabsContent>
        <TabsContent value="identifiers">
          <DetailRows
            compact={!full}
            rows={[
              { label: 'NCT ID', value: s.nctId },
              {
                label: 'Conditions',
                value: s.conditions.length > 0 ? s.conditions.join('; ') : 'Not reported',
              },
              {
                label: 'Linked topics',
                value:
                  s.diseases.length > 0
                    ? s.diseases.map((d) => d.name).join(', ')
                    : 'None approved yet',
              },
              { label: 'Retrieved', value: formatDate(s.retrievedAt) },
              { label: 'Source record', value: s.sourceRecordId },
              { label: 'Dataset', value: s.datasetVersion.label },
            ]}
          />
        </TabsContent>
      </Tabs>
      <p className="mt-3 text-[12px] leading-[18px] text-ink-secondary">
        Registration metadata only. No outcomes or treatment conclusions are shown.
      </p>
      {full ? actions : null}
    </DetailPanel>
  );
}
