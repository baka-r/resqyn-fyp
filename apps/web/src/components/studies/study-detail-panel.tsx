'use client';

import type { StudyDetail } from '@resqyn/shared';
import { StatusBadge } from '@/components/records/badges';
import { DetailPanel, DetailRows } from '@/components/records/detail-panel';
import { IdentifierChip } from '@/components/records/identifier-chip';
import { SaveToWorkspaceButton } from '@/components/records/save-button';
import { buttonVariants } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/cn';
import { formatDate, formatPartialDate } from '@/lib/format';

export function StudyDetailPanel({ study: s }: { study: StudyDetail }) {
  return (
    <DetailPanel kicker="Study detail" className="min-h-[606px] px-4">
      <h2 className="mt-4 text-[20px] font-semibold leading-[26px] text-ink">{s.title}</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <StatusBadge status={s.status} />
      </div>
      <Tabs defaultValue="overview" className="mt-3">
        <TabsList className="gap-5 border-b-0">
          <TabsTrigger value="overview" className="px-1">
            Overview
          </TabsTrigger>
          <TabsTrigger value="identifiers" className="px-1">
            Identifiers
          </TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="pt-4">
          <h3 className="text-[15px] font-semibold leading-5 text-ink">Identifiers</h3>
          <div className="mt-3">
            <IdentifierChip label="" value={s.nctId} url={s.sourceUrl} />
          </div>
          <DetailRows
            layout="columns"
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
        <TabsContent value="identifiers" className="pt-4">
          <DetailRows
            layout="columns"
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
      <p className="mt-4 text-[12.5px] leading-[18px] text-ink-secondary">
        Registration metadata only. No outcomes or treatment conclusions are shown.
      </p>
      <div className="mt-4 flex flex-col gap-3">
        {s.sourceUrl ? (
          <a
            href={s.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ size: 'lg' }), 'w-full')}
          >
            Open original ClinicalTrials.gov record
          </a>
        ) : (
          <p className="text-[12.5px] leading-[18px] text-ink-secondary">
            Original source link unavailable.
          </p>
        )}
        <SaveToWorkspaceButton kind="study" recordId={s.id} initiallySaved={s.saved} />
      </div>
    </DetailPanel>
  );
}
