import type { PublicationDetail } from '@resqyn/shared';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { formatDate, formatPartialDate } from '@/lib/format';
import { textLevelLabel } from './badges';
import { DetailPanel, DetailRows } from './detail-panel';
import { IdentifierChip } from './identifier-chip';
import { SaveToWorkspaceButton } from './save-button';

export function PublicationDetailPanel({ publication: p }: { publication: PublicationDetail }) {
  const precision = p.datePrecision ? ` (${p.datePrecision} precision)` : '';
  return (
    <DetailPanel kicker="Publication detail" className="min-h-[744px]">
      <h2 className="mt-4 text-[20px] font-semibold leading-[26px] text-ink">{p.title}</h2>
      <DetailRows
        rows={[
          {
            label: 'Authors',
            value:
              p.authors.length > 0
                ? p.authors.slice(0, 6).join(', ') + (p.authors.length > 6 ? ' et al.' : '')
                : 'Not reported',
          },
          { label: 'Journal', value: p.journal ?? 'Not reported' },
          {
            label: 'Published',
            value: p.publishedOn
              ? `${formatPartialDate(p.publishedOn, p.datePrecision)}${precision}`
              : 'Not reported',
          },
          { label: 'Source', value: p.source },
          { label: 'Retrieved', value: formatDate(p.retrievedAt) },
          { label: 'Text level', value: textLevelLabel(p.textLevel) },
          { label: 'Source record', value: p.sourceRecordId },
          { label: 'Dataset', value: p.datasetVersion.label },
          {
            label: 'Linked topics',
            value:
              p.diseases.length > 0
                ? p.diseases.map((d) => d.name).join(', ')
                : 'None approved yet',
          },
        ]}
      />
      {p.identifiers.length > 0 ? (
        <div className="mt-[14px] flex flex-wrap gap-2">
          {p.identifiers.map((id) => (
            <IdentifierChip
              key={`${id.type}-${id.value}`}
              label={id.label}
              value={id.value}
              url={id.url}
            />
          ))}
        </div>
      ) : null}
      {p.missingIdentifiers.length > 0 ? (
        <p className="mt-2 text-[12.5px] leading-[18px] text-ink-secondary">
          Not supplied by the source: {p.missingIdentifiers.join(', ')}.
        </p>
      ) : null}
      <p className="mt-[14px] text-[12.5px] leading-[18px] text-ink-secondary">
        Abstract is shown only where the source permits. Full text is not stored for records marked
        &lsquo;Title only&rsquo; or &lsquo;Abstract&rsquo;.
      </p>
      {p.abstract ? (
        <details className="mt-3 rounded-lg border border-line bg-surface p-3 text-[12.5px] leading-[18px]">
          <summary className="cursor-pointer font-medium text-ink">
            Abstract from the source
          </summary>
          <p className="mt-2 whitespace-pre-line text-ink-secondary">{p.abstract}</p>
        </details>
      ) : (
        <p className="mt-3 rounded-lg border border-line bg-surface p-3 text-[12.5px] leading-[18px] text-ink">
          Abstract unavailable: the source supplied none that can be shown.
        </p>
      )}
      <div className="mt-3 flex flex-col gap-3">
        {p.sourceUrl ? (
          <a
            href={p.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ size: 'lg' }), 'w-full')}
          >
            Open original source
          </a>
        ) : (
          <p className="text-[12.5px] leading-[18px] text-ink-secondary">
            Original source link unavailable.
          </p>
        )}
        <SaveToWorkspaceButton kind="publication" recordId={p.id} initiallySaved={p.saved} />
      </div>
    </DetailPanel>
  );
}
