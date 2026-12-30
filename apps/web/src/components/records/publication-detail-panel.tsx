import type { PublicationDetail } from '@resqyn/shared';
import { buttonVariants } from '@/components/ui/button';
import { ExternalLink } from '@/components/ui/icons';
import { cn } from '@/lib/cn';
import { formatDate, formatPartialDate } from '@/lib/format';
import { TextLevelBadge, textLevelLabel } from './badges';
import { DetailPanel, DetailRows } from './detail-panel';
import { IdentifierChip } from './identifier-chip';
import { SaveToWorkspaceButton } from './save-button';

/**
 * A publication beside its list (the main facts), or as its own record view (`full`): every
 * field the source and the dataset hold, with the abstract open.
 */
export function PublicationDetailPanel({
  publication: p,
  full = false,
  className,
}: {
  publication: PublicationDetail;
  full?: boolean;
  className?: string;
}) {
  const precision = p.datePrecision ? ` (${p.datePrecision} precision)` : '';
  const journal = { label: 'Journal', value: p.journal ?? 'Not reported' };
  const published = {
    label: 'Published',
    value: p.publishedOn
      ? `${formatPartialDate(p.publishedOn, p.datePrecision)}${precision}`
      : 'Not reported',
  };
  const source = { label: 'Source', value: p.source };
  const retrieved = { label: 'Retrieved', value: formatDate(p.retrievedAt) };
  const topics = {
    label: 'Linked topics',
    value: p.diseases.length > 0 ? p.diseases.map((d) => d.name).join(', ') : 'None approved yet',
  };
  const authors = {
    label: 'Authors',
    value:
      p.authors.length > 0
        ? p.authors.slice(0, 6).join(', ') + (p.authors.length > 6 ? ' et al.' : '')
        : 'Not reported',
  };
  const rows = full
    ? [
        authors,
        journal,
        published,
        source,
        retrieved,
        { label: 'Text level', value: textLevelLabel(p.textLevel) },
        { label: 'Source record', value: p.sourceRecordId },
        { label: 'Dataset', value: p.datasetVersion.label },
        topics,
      ]
    : [journal, published, source, retrieved, topics];

  const actions = (
    <div className={cn('mt-4 flex flex-col gap-2', full && 'sm:flex-row sm:items-start')}>
      {p.sourceUrl ? (
        <a
          href={p.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ size: 'lg' }), full ? 'sm:flex-1' : 'w-full')}
        >
          <ExternalLink aria-hidden="true" className="size-4" />
          Open original source
        </a>
      ) : (
        <p className="text-[13px] leading-5 text-ink-secondary">
          Original source link unavailable.
        </p>
      )}
      <div className={cn(full && 'sm:flex-1')}>
        <SaveToWorkspaceButton kind="publication" recordId={p.id} initiallySaved={p.saved} />
      </div>
    </div>
  );

  return (
    <DetailPanel
      kicker="Publication detail"
      badge={<TextLevelBadge level={p.textLevel} />}
      className={className}
    >
      <h2
        className={cn(
          'mt-3 font-semibold text-ink',
          full ? 'text-[20px] leading-7' : 'text-[17px] leading-6',
        )}
      >
        {p.title}
      </h2>
      <DetailRows rows={rows} compact={!full} />
      {/* Beside the list the actions come first, so they are on screen without scrolling. */}
      {full ? null : actions}
      {p.identifiers.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2">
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
        <p className="mt-2 text-[12px] leading-[18px] text-ink-secondary">
          Not supplied by the source: {p.missingIdentifiers.join(', ')}.
        </p>
      ) : null}
      {p.abstract ? (
        <details open={full} className="mt-3 rounded-md border border-line bg-subtle p-3">
          <summary className="cursor-pointer text-[13.5px] font-semibold leading-5 text-ink">
            Abstract from the source
          </summary>
          <p className="mt-2 whitespace-pre-line text-[13.5px] leading-[22px] text-ink">
            {p.abstract}
          </p>
        </details>
      ) : (
        <p className="mt-3 rounded-md border border-line bg-subtle p-3 text-[13px] leading-5 text-ink">
          Abstract unavailable: the source supplied none that can be shown.
        </p>
      )}
      <p className="mt-3 text-[12px] leading-[18px] text-ink-secondary">
        Abstract is shown only where the source permits. Full text is not stored for records marked
        &lsquo;Title only&rsquo; or &lsquo;Abstract&rsquo;.
      </p>
      {full ? actions : null}
    </DetailPanel>
  );
}
