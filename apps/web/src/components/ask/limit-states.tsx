import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CircleAlert, Shield } from '@/components/ui/icons';
import { cn } from '@/lib/cn';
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
    <Card className="mt-6 p-4 pb-[14px] first:mt-0">
      <Badge tone={kind === 'publication' ? 'info' : 'neutral'} className="py-[4px]">
        {kind === 'publication' ? 'Publication' : 'Study'}
      </Badge>
      <div className="mt-3">
        <SourceChip label={chip} kind={kind} />
      </div>
      <p className="mt-[10px] text-[12px] leading-5 text-ink">{level}</p>
    </Card>
  );
}

/** S09: sample limit states (what Ask Resqyn says when the dataset cannot support an answer). */
export function LimitStates() {
  return (
    <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_366px]">
      <div>
        <p className="text-right text-[12px] leading-4 text-ink-secondary">
          You &bull; example question
        </p>
        <p className="mt-[8px] w-fit rounded-[14px] bg-action px-4 py-3 text-[14px] leading-[22px] text-white md:ml-auto md:w-[480px]">
          What can these sample records tell me about treatment?
        </p>
        <section
          aria-labelledby="limit-heading"
          className="mt-6 rounded-xl border border-line bg-surface p-6 pb-[23px]"
        >
          <div className="flex items-center gap-3">
            <CircleAlert aria-hidden="true" className="size-6 text-ink" strokeWidth={1.75} />
            <Badge tone="warning" className="py-[4px]">
              Not enough evidence in this dataset
            </Badge>
          </div>
          <h2
            id="limit-heading"
            className="mt-4 text-[18px] font-semibold leading-7 tracking-[-0.005em] text-ink"
          >
            I can&rsquo;t support an answer from the available records.
          </h2>
          <p className="mt-[14px] text-[14px] leading-[22px] text-ink">
            This does not mean that no evidence exists elsewhere. Relevant research may be outside
            this dataset or unavailable at the text level provided.
          </p>
          <p className="mt-[15px] text-[12px] leading-5 text-ink-secondary">
            No conclusion about treatment effectiveness can be drawn from this sample response.
          </p>
        </section>
        <section
          aria-labelledby="research-only-heading"
          className="mt-6 rounded-xl border border-line bg-subtle p-6 pb-[23px]"
        >
          <div className="flex items-center gap-3">
            <Shield aria-hidden="true" className="size-6 text-ink" strokeWidth={1.75} />
            <h2
              id="research-only-heading"
              className="text-[18px] font-semibold leading-7 tracking-[-0.005em] text-ink"
            >
              Research information only
            </h2>
          </div>
          <p className="mt-[14px] text-[14px] leading-[22px] text-ink">
            I can help you explore research records, but I can&rsquo;t provide a diagnosis or
            treatment advice.
          </p>
          <p className="mt-[15px] text-[12px] leading-5 text-ink-secondary">
            For personal medical decisions, speak with a qualified healthcare professional.
          </p>
          <Link
            href="/publications"
            className={cn(buttonVariants({ size: 'lg' }), 'mt-4 h-8 rounded-lg px-4 text-[12px]')}
          >
            Show relevant records
          </Link>
        </section>
        <Composer placeholder="Ask about available records instead…" className="mt-6" compact />
      </div>
      <aside
        aria-label="Available records"
        className="min-h-[636px] rounded-xl border border-line bg-subtle p-6"
      >
        <h2 className="text-[18px] font-semibold leading-7 text-ink">Available records</h2>
        <p className="mt-[22px] text-[12px] leading-[18px] text-ink-secondary">
          Sample source context, not evidence for a medical answer.
        </p>
        <div className="mt-6">
          <RecordCard kind="publication" chip="PMID 34123456" level="Text level: Abstract only" />
          <RecordCard kind="study" chip="NCT05123456" level="Text level: Title only" />
        </div>
        <h3 className="mt-[23px] text-[14px] font-semibold leading-[22px] text-ink">
          What you can do next
        </h3>
        <ul className="mt-[23px] text-[12px] leading-[18px] text-ink-secondary">
          <li>&bull; Review the original source records.</li>
          <li>&bull; Rephrase your question about record metadata.</li>
          <li>&bull; Check research beyond this dataset.</li>
        </ul>
      </aside>
    </div>
  );
}
