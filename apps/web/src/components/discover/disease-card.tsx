import Link from 'next/link';
import type { DiseaseSummary } from '@resqyn/shared';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { ChevronRight, Search } from '@/components/ui/icons';
import { cn } from '@/lib/cn';
import { formatDate, formatNumber } from '@/lib/format';

/** One pilot topic. On phones the whole card opens the profile. */
export function DiseaseCard({ disease }: { disease: DiseaseSummary }) {
  const also = disease.synonyms.slice(0, 2).join(', ');
  return (
    <Card className="relative grid grid-cols-[minmax(0,1fr)_auto] content-start items-center gap-x-3 p-4 md:p-5">
      <span
        aria-hidden="true"
        className="col-start-1 row-start-1 hidden size-10 items-center justify-center rounded-md bg-brand-subtle text-brand md:flex"
      >
        <Search className="size-5" />
      </span>
      {disease.inPilot ? (
        <Badge tone="success" className="col-start-2 row-start-1 justify-self-end">
          In pilot
        </Badge>
      ) : null}
      <h2 className="col-start-1 row-start-1 text-[16px] font-semibold leading-6 text-ink md:col-span-2 md:row-start-2 md:mt-4 md:text-[18px] md:leading-7">
        {disease.name}
      </h2>
      <p className="col-span-2 mt-1 min-h-5 truncate text-[13px] leading-5 text-ink-secondary">
        {disease.matchedTerm && disease.matchedTerm !== disease.name
          ? `Matched: ${disease.matchedTerm}`
          : also}
      </p>
      <dl className="col-start-1 mt-2 flex flex-wrap items-end gap-x-4 md:col-span-2 md:mt-3 md:gap-x-8">
        {[
          ['Publications', disease.publicationCount],
          ['Studies', disease.studyCount],
        ].map(([label, count]) => (
          <div key={label} className="flex items-baseline gap-1 md:flex-col md:gap-0">
            <dt className="text-[13px] leading-5 text-ink-secondary max-md:order-2 max-md:lowercase md:text-[12px]">
              {label}
            </dt>
            <dd className="text-[13px] font-semibold leading-5 text-ink md:text-[24px] md:leading-8">
              {formatNumber(Number(count))}
            </dd>
          </div>
        ))}
      </dl>
      <p className="col-span-2 mt-2 hidden text-[12px] leading-4 text-ink-secondary md:block">
        {disease.retrievedAt
          ? `Source data retrieved ${formatDate(disease.retrievedAt)}`
          : 'No source data retrieved yet'}
      </p>
      <Link
        href={`/discover/${disease.slug}`}
        className={cn(
          'col-start-2 mt-2 justify-self-end rounded-md max-md:after:absolute max-md:after:inset-0 md:col-span-2 md:col-start-1 md:mt-4 md:w-full',
          'md:inline-flex md:h-10 md:items-center md:justify-center',
          'md:border md:border-line md:bg-surface md:text-[13.5px] md:font-semibold md:text-ink md:hover:bg-subtle',
        )}
        aria-label={`Open profile: ${disease.name}`}
      >
        <span className="max-md:hidden">Open profile</span>
        <ChevronRight aria-hidden="true" className="size-5 text-ink-secondary md:hidden" />
      </Link>
    </Card>
  );
}
