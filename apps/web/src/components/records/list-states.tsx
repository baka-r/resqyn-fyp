import Link from 'next/link';
import type { DatasetVersionRef } from '@resqyn/shared';
import { StatusNote } from '@/components/shell/status-note';
import { buttonVariants } from '@/components/ui/button';
import { Database, Inbox, Info, Search, TriangleAlert } from '@/components/ui/icons';
import { StateCard } from '@/components/ui/state';
import { cn } from '@/lib/cn';
import { formatLongDate } from '@/lib/format';

const linkClasses = buttonVariants({ variant: 'outline' });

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
    <nav aria-label="Record type" className="flex gap-6 border-b border-line">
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
            '-mb-px flex min-h-11 items-center border-b-2 px-1 text-[13.5px] font-semibold leading-5',
            active === key
              ? 'border-brand text-ink'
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
    <StateCard
      role="status"
      tone="warning"
      icon={<TriangleAlert className="size-6" />}
      title="These filters are not valid"
      className="mt-4"
      action={
        <Link href={href} className={linkClasses}>
          Clear filters
        </Link>
      }
    >
      One of the filters or the page number cannot be used, so no records are shown. This is not an
      empty result.
    </StateCard>
  );
}

export function NotInPilot() {
  return (
    <StateCard
      role="status"
      tone="info"
      icon={<Info className="size-6" />}
      title="This topic is not in the pilot"
      className="mt-4"
      action={
        <Link href="/discover" className={linkClasses}>
          See the pilot topics
        </Link>
      }
    >
      That does not mean research on it does not exist.
    </StateCard>
  );
}

/** Which dataset version the list comes from, for the page description. */
export function datasetSentence(version: DatasetVersionRef): string {
  return `Dataset ${version.label}, published ${formatLongDate(version.publishedAt)}.`;
}

/** Notices about the dataset behind a list: nothing published, or a newer version. */
export function DatasetNotice({
  version,
  superseded,
}: {
  version: DatasetVersionRef | null;
  superseded: boolean;
}) {
  if (!version) {
    return (
      <StateCard
        role="status"
        icon={<Database className="size-6" />}
        title="No dataset has been published yet"
        className="mt-4"
      >
        Records appear after an administrator publishes a validated dataset.
      </StateCard>
    );
  }
  return superseded ? (
    <StatusNote title="A newer dataset has been published" tone="info" className="mt-4">
      The list now shows dataset {version.label} from its first page.
    </StatusNote>
  ) : null;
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
    <StateCard
      role="status"
      icon={filtered || pastEnd ? <Search className="size-6" /> : <Inbox className="size-6" />}
      title={
        pastEnd ? 'No more results' : filtered ? 'No records match' : `No ${noun} published yet`
      }
      action={
        pastEnd || filtered ? (
          <Link href={pastEnd ? firstPageHref : clearHref} className={linkClasses}>
            {pastEnd ? 'Go to the first page' : 'Clear filters'}
          </Link>
        ) : (
          <Link href="/discover" className={linkClasses}>
            Go to Discover
          </Link>
        )
      }
    >
      {pastEnd
        ? 'This page is past the last result.'
        : filtered
          ? `No ${noun} match the active filters. Try fewer filters or a different word. This does not mean no research exists.`
          : 'They appear after an administrator publishes a dataset.'}
    </StateCard>
  );
}
