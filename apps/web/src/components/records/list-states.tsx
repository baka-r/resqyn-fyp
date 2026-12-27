import Link from 'next/link';
import { StatusNote } from '@/components/shell/status-note';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import type { DatasetVersionRef } from '@resqyn/shared';

const linkClasses = cn(buttonVariants({ variant: 'outline', size: 'md' }), 'mt-3');

/** Publications and study registrations are different kinds of evidence, listed separately. */
export function RecordTypeSwitch({
  active,
  disease,
  q,
}: {
  active: 'publications' | 'studies';
  disease: string | undefined;
  q: string | undefined;
}) {
  const search = new URLSearchParams();
  if (disease) search.set('disease', disease);
  if (q) search.set('q', q);
  const suffix = search.size > 0 ? `?${search.toString()}` : '';
  return (
    <nav aria-label="Record type" className="mb-4 flex gap-6 border-b border-line">
      {(
        [
          ['publications', '/publications', 'Publications'],
          ['studies', '/studies', 'Clinical studies'],
        ] as const
      ).map(([key, href, label]) => (
        <Link
          key={key}
          href={`${href}${suffix}`}
          aria-current={active === key ? 'page' : undefined}
          className={cn(
            '-mb-px border-b-2 px-1 pb-[9px] pt-1 text-[13px] font-medium leading-5',
            active === key
              ? 'border-ink text-ink'
              : 'border-transparent text-ink-secondary hover:text-ink',
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function InvalidFilters({ href }: { href: string }) {
  return (
    <StatusNote title="These filters are not valid" tone="warning" className="mt-5">
      <p>
        One of the filters or the page number cannot be used, so no records are shown. This is not
        an empty result.
      </p>
      <Link href={href} className={linkClasses}>
        Clear filters
      </Link>
    </StatusNote>
  );
}

export function NotInPilot() {
  return (
    <StatusNote title="This topic is not in the pilot" tone="info" className="mt-5">
      <p>That does not mean research on it does not exist.</p>
      <Link href="/discover" className={linkClasses}>
        See the pilot topics
      </Link>
    </StatusNote>
  );
}

/** Which published dataset the list comes from, or that nothing has been published yet. */
export function DatasetLine({
  version,
  superseded,
  disease,
}: {
  version: DatasetVersionRef | null;
  superseded: boolean;
  disease: { slug: string; name: string } | undefined;
}) {
  if (!version) {
    return (
      <StatusNote title="No dataset has been published yet" className="mt-4">
        Records appear after an administrator publishes a validated dataset.
      </StatusNote>
    );
  }
  return (
    <>
      {superseded ? (
        <StatusNote title="A newer dataset has been published" tone="info" className="mt-4">
          The list now shows dataset {version.label} from its first page.
        </StatusNote>
      ) : null}
      <p className="mt-3 text-[12.5px] leading-[18px] text-ink-secondary">
        Dataset {version.label}, published {formatDate(version.publishedAt)}.
        {disease ? (
          <>
            {' '}
            <Link href={`/discover/${disease.slug}?tab=coverage`} className="text-brand underline">
              Coverage for {disease.name}
            </Link>
          </>
        ) : null}
      </p>
    </>
  );
}

export function EmptyList({
  noun,
  filtered,
  pastEnd,
  firstPageHref,
  clearHref,
}: {
  noun: string;
  filtered: boolean;
  /** The page number is beyond the last result. */
  pastEnd: boolean;
  firstPageHref: string;
  clearHref: string;
}) {
  return (
    <div role="status" className="px-4 py-8 text-center text-[13px] text-ink-secondary">
      <p>
        {pastEnd
          ? 'This page is past the last result.'
          : filtered
            ? `No ${noun} match the active filters. Clear a filter or search for another term.`
            : `No published ${noun} yet.`}
      </p>
      {pastEnd || filtered ? (
        <Link href={pastEnd ? firstPageHref : clearHref} className={linkClasses}>
          {pastEnd ? 'Go to the first page' : 'Clear filters'}
        </Link>
      ) : null}
    </div>
  );
}
