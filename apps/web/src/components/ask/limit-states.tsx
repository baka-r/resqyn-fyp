import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ArrowRight, Shield, TriangleAlert } from '@/components/ui/icons';
import { Composer } from './composer';
import { SourceChip } from './source-chip';

function RecordCard({
  kind,
  chip,
  level,
}: {
  kind: 'publication' | 'study';
  chip: string;
  level: string;
}) {
  return (
    <Card className="p-4">
      <Badge tone={kind === 'publication' ? 'info' : 'neutral'}>
        {kind === 'publication' ? 'Publication' : 'Study'}
      </Badge>
      <div className="mt-2">
        <SourceChip label={chip} kind={kind} />
      </div>
      <p className="mt-2 text-[13px] leading-5 text-ink">{level}</p>
    </Card>
  );
}

/** S09: sample limit states (what Ask Resqyn says when the dataset cannot support an answer). */
export function LimitStates() {
  return (
    <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col items-end">
          <p className="text-[12px] leading-4 text-ink-secondary">You · example question</p>
          <p className="mt-1.5 max-w-[480px] rounded-xl bg-action px-4 py-3 text-[14px] leading-[22px] text-white">
            What can these sample records tell me about treatment?
          </p>
        </div>
        <section
          aria-labelledby="limit-heading"
          className="rounded-xl border border-line bg-surface p-5"
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-md bg-warning-bg text-warning">
              <TriangleAlert aria-hidden="true" className="size-5" />
            </span>
            <Badge tone="warning">Not enough evidence in this dataset</Badge>
          </div>
          <h2 id="limit-heading" className="mt-3 text-[17px] font-semibold leading-6 text-ink">
            I can&rsquo;t support an answer from the available records.
          </h2>
          <p className="mt-2 text-[14px] leading-[22px] text-ink">
            This does not mean that no evidence exists elsewhere. Relevant research may be outside
            this dataset or unavailable at the text level provided.
          </p>
          <p className="mt-2 text-[12px] leading-[18px] text-ink">
            No conclusion about treatment effectiveness can be drawn from this sample response.
          </p>
        </section>
        <section
          aria-labelledby="research-only-heading"
          className="rounded-xl border border-line bg-surface p-5"
        >
          <div className="flex items-center gap-2">
            <span className="mr-1 flex size-10 items-center justify-center rounded-md bg-info-bg text-info">
              <Shield aria-hidden="true" className="size-5" />
            </span>
            <h2 id="research-only-heading" className="text-[17px] font-semibold leading-6 text-ink">
              Research information only
            </h2>
          </div>
          <p className="mt-2 text-[14px] leading-[22px] text-ink">
            I can help you explore research records, but I can&rsquo;t provide a diagnosis or
            treatment advice.
          </p>
          <p className="mt-2 text-[12px] leading-[18px] text-ink-secondary">
            For personal medical decisions, speak with a qualified healthcare professional.
          </p>
          <Link href="/publications" className={`${buttonVariants({ variant: 'outline' })} mt-4`}>
            Show relevant records
          </Link>
        </section>
        <Composer placeholder="Ask about available records instead…" />
      </div>
      <aside
        aria-label="Available records"
        className="rounded-xl border border-line bg-subtle p-4 md:p-5"
      >
        <h2 className="text-[16px] font-semibold leading-6 text-ink">Available records</h2>
        <p className="mt-1 text-[12px] leading-[18px] text-ink-secondary">
          Sample source context, not evidence for a medical answer.
        </p>
        <div className="mt-3 flex flex-col gap-3">
          <RecordCard kind="publication" chip="PMID 34123456" level="Text level: Abstract only" />
          <RecordCard kind="study" chip="NCT05123456" level="Text level: Title only" />
        </div>
        <h3 className="mt-4 text-[14px] font-semibold leading-5 text-ink">What you can do next</h3>
        <ul className="mt-2 flex flex-col gap-2 text-[13px] leading-5 text-ink-secondary">
          {[
            'Review the original source records.',
            'Rephrase your question about record metadata.',
            'Check research beyond this dataset.',
          ].map((step) => (
            <li key={step} className="flex gap-2">
              <ArrowRight aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand" />
              {step}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
