import Link from 'next/link';
import type { AskChart, AskOutcome, AskRecord, AskReply, AskStats } from '@resqyn/shared';
import { Bars, STATUS_TONES } from '@/components/dashboard/status-bars';
import { YearBars } from '@/components/dashboard/year-bars';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { ExternalLink } from '@/components/ui/icons';
import { formatDate, formatNumber } from '@/lib/format';

const NOTICES: Partial<Record<AskOutcome, { label: string; tone: 'warning' | 'info' }>> = {
  insufficient_evidence: { label: 'Not enough evidence in this dataset', tone: 'warning' },
  refused_medical_advice: { label: 'No medical advice', tone: 'warning' },
  out_of_scope: { label: 'Outside this dataset', tone: 'info' },
  records_only: { label: 'Records only', tone: 'info' },
  error: { label: 'Something went wrong', tone: 'warning' },
};

function Stats({ stats }: { stats: AskStats }) {
  const tiles = [
    ['Publications', formatNumber(stats.publications)],
    ['Studies', formatNumber(stats.studies)],
    ['Recruiting', formatNumber(stats.recruiting)],
    ['Newest paper', stats.latestPublicationYear?.toString() ?? 'Not reported'],
  ];
  return (
    <dl className="grid grid-cols-2 gap-2 md:grid-cols-4">
      {tiles.map(([label, value]) => (
        <div key={label} className="rounded-lg border border-line px-3 py-2">
          <dt className="text-[12px] leading-4 text-ink-secondary">{label}</dt>
          <dd className="mt-1 text-[20px] font-semibold leading-7 tabular-nums text-ink">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Chart({ chart }: { chart: AskChart }) {
  return (
    <figure className="rounded-lg border border-line p-4">
      <figcaption className="mb-3 text-[13px] font-semibold leading-5 text-ink">
        {chart.title}
      </figcaption>
      {chart.kind === 'years' ? (
        <YearBars
          data={chart.items.map((item) => ({ year: Number(item.code), count: item.count }))}
        />
      ) : (
        <Bars
          inline
          items={chart.items.map((item) => ({
            key: item.code,
            label: item.label,
            count: item.count,
            tone: STATUS_TONES[item.code] ?? 'bg-brand',
          }))}
        />
      )}
    </figure>
  );
}

function RecordItem({
  record,
  anchor,
  disease,
}: {
  record: AskRecord;
  anchor: string;
  disease: string | undefined;
}) {
  const publication = record.type === 'publication';
  const query = new URLSearchParams({ ...(disease ? { disease } : {}), selected: record.id });
  return (
    <li id={anchor} className="rounded-lg border border-line p-3">
      <div className="flex items-center gap-2">
        <span className="text-[12px] font-semibold leading-4 text-ink-secondary">
          [{record.ref}]
        </span>
        <Badge tone={publication ? 'info' : 'neutral'}>
          {publication ? 'Publication' : 'Study'}
        </Badge>
      </div>
      <Link
        href={`/${publication ? 'publications' : 'studies'}?${query}`}
        className="mt-1.5 block text-[14px] font-semibold leading-5 text-ink hover:text-brand hover:underline"
      >
        {record.title}
      </Link>
      <p className="mt-1 text-[12px] leading-[18px] text-ink-secondary">
        {record.details.join(' · ')}
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 text-[12px] leading-[18px] text-ink-secondary">
        {record.identifier ? <span className="break-all">{record.identifier}</span> : null}
        {record.sourceUrl ? (
          <a
            href={record.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-7 items-center gap-1 font-semibold text-brand hover:underline"
          >
            Open at {record.source}
            <ExternalLink aria-hidden="true" className="size-3" />
          </a>
        ) : (
          <span>{record.source}</span>
        )}
      </p>
    </li>
  );
}

/** One reply of Ask Resqyn: the message, then whatever the records support. */
export function Reply({
  reply,
  id,
  pending,
  onSuggest,
}: {
  reply: AskReply;
  id: string;
  pending: boolean;
  onSuggest: (question: string) => void;
}) {
  const notice = NOTICES[reply.outcome];
  return (
    <article className="flex min-w-0 flex-col gap-3">
      <p className="text-[12px] leading-4 text-ink-secondary">
        Resqyn
        {reply.disease ? ` · ${reply.disease.name}` : ''}
        {reply.datasetVersion
          ? ` · Dataset ${reply.datasetVersion.label}, ${formatDate(reply.datasetVersion.publishedAt)}`
          : ''}
      </p>
      {notice ? (
        <div>
          <Badge tone={notice.tone}>{notice.label}</Badge>
        </div>
      ) : null}
      <p className="max-w-[640px] rounded-xl bg-subtle px-4 py-3 text-[14px] leading-[22px] text-ink">
        {reply.message}
      </p>
      {reply.claims.length ? (
        <ul className="flex max-w-[640px] flex-col gap-2">
          {reply.claims.map((claim) => (
            <li
              key={claim.text}
              className="rounded-xl bg-subtle px-4 py-3 text-[14px] leading-[22px] text-ink"
            >
              {claim.text}{' '}
              {claim.citations.map((ref) => (
                <a
                  key={ref}
                  href={`#${id}-${ref}`}
                  aria-label={`Source ${ref}`}
                  className="font-semibold text-brand hover:underline"
                >
                  [{ref}]
                </a>
              ))}
            </li>
          ))}
        </ul>
      ) : null}
      {reply.generated ? (
        <p className="text-[12px] leading-[18px] text-ink-secondary">
          Written by an AI model from the records below. It can be wrong: check the sources. Not
          medical advice.
        </p>
      ) : null}
      {reply.stats ? <Stats stats={reply.stats} /> : null}
      {reply.charts.map((chart) => (
        <Chart key={chart.title} chart={chart} />
      ))}
      {reply.records.length ? (
        <ol aria-label="Records" className="flex flex-col gap-2">
          {reply.records.map((record) => (
            <RecordItem
              key={record.ref}
              record={record}
              anchor={`${id}-${record.ref}`}
              disease={reply.disease?.slug}
            />
          ))}
        </ol>
      ) : null}
      {reply.links.length ? (
        <div className="flex flex-wrap gap-2">
          {reply.links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              {link.label}
            </Link>
          ))}
        </div>
      ) : null}
      {reply.suggestions.length ? (
        <div className="flex flex-wrap gap-2" aria-label="Suggested questions" role="group">
          {reply.suggestions.map((suggestion) => (
            <Button
              key={suggestion}
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={() => onSuggest(suggestion)}
              className="border border-dashed border-line"
            >
              {suggestion}
            </Button>
          ))}
        </div>
      ) : null}
    </article>
  );
}
