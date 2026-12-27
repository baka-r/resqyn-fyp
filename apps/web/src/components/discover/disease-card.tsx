import Link from 'next/link';
import type { DiseaseSummary } from '@resqyn/shared';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/cn';
import { formatDate, formatNumber } from '@/lib/format';

export function DiseaseCard({ disease }: { disease: DiseaseSummary }) {
  const also = disease.synonyms.slice(0, 2).join(', ');
  return (
    <Card className="flex flex-col p-4">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[18px] font-semibold leading-[28px] text-ink">{disease.name}</h2>
        {disease.inPilot ? (
          <Badge tone="success" className="mt-[2px]">
            In pilot
          </Badge>
        ) : null}
      </div>
      <p className="mt-2 min-h-5 truncate text-[13px] leading-5 text-ink-secondary">
        {disease.matchedTerm && disease.matchedTerm !== disease.name
          ? `Matched: ${disease.matchedTerm}`
          : also
            ? `Also: ${also}`
            : ''}
      </p>
      <dl className="mt-[8px] flex gap-6">
        <div>
          <dt className="text-[12px] leading-5 text-ink-secondary">Publications</dt>
          <dd className="text-[20px] font-semibold leading-[26px] text-ink">
            {formatNumber(disease.publicationCount)}
          </dd>
        </div>
        <div>
          <dt className="text-[12px] leading-5 text-ink-secondary">Studies</dt>
          <dd className="text-[20px] font-semibold leading-[26px] text-ink">
            {formatNumber(disease.studyCount)}
          </dd>
        </div>
      </dl>
      <p className="mt-[9px] text-[13px] leading-5 text-ink-secondary">
        {disease.retrievedAt
          ? `Source data retrieved ${formatDate(disease.retrievedAt)}`
          : 'No source data retrieved yet'}
      </p>
      <Link
        href={`/discover/${disease.slug}`}
        className={cn(buttonVariants({ variant: 'outline', size: 'md' }), 'mt-3 w-full')}
        aria-label={`Open profile: ${disease.name}`}
      >
        Open profile
      </Link>
    </Card>
  );
}
