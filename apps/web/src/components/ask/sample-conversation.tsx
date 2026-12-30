import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Sparkle } from '@/components/ui/icons';
import { Composer } from './composer';
import { SourceChip } from './source-chip';

const SUGGESTIONS = ['Which records are available?', 'What text can I read?'];

function AssistantBubble({ children }: { children: React.ReactNode }) {
  return (
    <p className="max-w-[520px] rounded-xl bg-subtle px-4 py-3 text-[14px] leading-[22px] text-ink">
      {children}
    </p>
  );
}

function EvidenceCard({
  number,
  kind,
  title,
  chip,
  level,
  note,
}: {
  number: number;
  kind: 'publication' | 'study';
  title: string;
  chip: string;
  level: string;
  note: string;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <Badge tone={kind === 'publication' ? 'info' : 'neutral'}>
          {kind === 'publication' ? 'Publication' : 'Study'}
        </Badge>
        <span className="text-[12px] font-semibold text-ink-secondary">[{number}]</span>
      </div>
      <h3 className="mt-2 text-[14px] font-semibold leading-5 text-ink">{title}</h3>
      <SourceChip label={chip} kind={kind} className="mt-2" />
      <p className="mt-2 text-[13px] leading-5 text-ink">{level}</p>
      <p className="mt-1 text-[12px] leading-[18px] text-ink-secondary">{note}</p>
    </Card>
  );
}

/** S08: the sample conversation. Labelled as a sample: there is no AI backend in this release. */
export function SampleConversation() {
  return (
    <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section
        aria-label="Sample conversation"
        className="flex flex-col rounded-xl border border-line bg-surface p-4 md:p-6 xl:min-h-[600px]"
      >
        <p className="self-end text-[12px] leading-4 text-ink-secondary">You</p>
        <p className="mt-1.5 max-w-[480px] self-end rounded-xl bg-action px-4 py-3 text-[14px] leading-[22px] text-white">
          What information is available in these sample records?
        </p>
        <div className="mt-4 flex gap-3">
          <span
            aria-hidden="true"
            className="hidden size-9 shrink-0 items-center justify-center rounded-md bg-brand-subtle text-brand sm:flex"
          >
            <Sparkle className="size-4" />
          </span>
          <div className="flex min-w-0 flex-col items-start gap-2">
            <p className="text-[12px] leading-4 text-ink-secondary">Resqyn · sample response</p>
            <AssistantBubble>
              The sample publication is marked &ldquo;Abstract only&rdquo;. No full text is included
              in this example. [1]
            </AssistantBubble>
            <AssistantBubble>
              The sample study is marked &ldquo;Title only&rdquo;. A title alone cannot support an
              outcome summary. [2]
            </AssistantBubble>
            <p className="text-[12px] leading-[18px] text-ink-secondary">
              This example describes record availability, not medical findings.
            </p>
          </div>
        </div>
        <div className="mt-auto pt-6">
          <p className="text-[12px] font-semibold leading-5 text-ink-secondary">
            Suggested questions
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {SUGGESTIONS.map((suggestion) => (
              <li key={suggestion}>
                <Link
                  href="/publications"
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  {suggestion}
                </Link>
              </li>
            ))}
          </ul>
          <Composer placeholder="Ask about the sample dataset…" className="mt-3" />
          <p className="mt-2 text-[12px] leading-[18px] text-ink-secondary">
            Responses are limited to the records and text available in this dataset.
          </p>
        </div>
      </section>
      <aside
        aria-label="Evidence used"
        className="rounded-xl border border-line bg-subtle p-4 md:p-5"
      >
        <h2 className="text-[16px] font-semibold leading-6 text-ink">Evidence used</h2>
        <p className="mt-1 text-[12px] leading-5 text-ink-secondary">
          2 sample records · no medical claims
        </p>
        <div className="mt-3 flex flex-col gap-3">
          <EvidenceCard
            number={1}
            kind="publication"
            title="Sample publication record"
            chip="PMID 34123456"
            level="Text level: Abstract only"
            note="Only the sample abstract field is available."
          />
          <EvidenceCard
            number={2}
            kind="study"
            title="Sample study record"
            chip="NCT05123456"
            level="Text level: Title only"
            note="Only the sample title field is available."
          />
        </div>
        <p className="mt-3 text-[12px] leading-[18px] text-ink-secondary">
          Citations identify sample source records; they do not imply clinical validation.
        </p>
      </aside>
    </div>
  );
}
