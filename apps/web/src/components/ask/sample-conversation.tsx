import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { FileText, FlaskConical } from '@/components/ui/icons';
import { Composer } from './composer';
import { SourceChip } from './source-chip';

const SUGGESTIONS = ['Which records are available?', 'What text can I read?'];

function AssistantBubble({ children }: { children: string }) {
  return (
    <p className="max-w-[480px] rounded-xl border border-line bg-surface px-4 py-3 text-[14px] leading-[22px] text-ink">
      {children}
    </p>
  );
}

function EvidenceCard({
  kind,
  title,
  chip,
  level,
  note,
}: {
  kind: 'publication' | 'study';
  title: string;
  chip: string;
  level: string;
  note: string;
}) {
  const Icon = kind === 'publication' ? FileText : FlaskConical;
  return (
    <Card className="mt-6 p-4 first:mt-0">
      <div className="flex items-center gap-2">
        <Icon aria-hidden="true" className="size-[22px] text-ink" strokeWidth={2} />
        <Badge tone={kind === 'publication' ? 'info' : 'neutral'} className="py-[4px]">
          {kind === 'publication' ? 'Publication' : 'Study'}
        </Badge>
      </div>
      <h3 className="mt-[11px] text-[14px] font-semibold leading-[22px] text-ink">{title}</h3>
      <SourceChip label={chip} kind={kind} className="mt-[10px]" />
      <p className="mt-[11px] text-[12px] leading-5 text-ink">{level}</p>
      <p className="mt-[9px] text-[12px] leading-5 text-ink-secondary">{note}</p>
    </Card>
  );
}

/** S08: the sample conversation. Labelled as a sample: there is no AI backend in this release. */
export function SampleConversation() {
  return (
    <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_366px]">
      <section
        aria-label="Sample conversation"
        className="flex min-h-[666px] flex-col rounded-xl border border-line bg-surface p-6"
      >
        <div className="flex flex-col">
          <p className="text-right text-[12px] leading-4 text-ink-secondary">You</p>
          <p className="mt-[7px] self-end rounded-[14px] bg-action px-4 py-3 text-[14px] leading-[22px] text-white md:w-[480px]">
            What information is available in these sample records?
          </p>
          <p className="mt-[15px] text-[12px] leading-5 text-ink-secondary">
            Resqyn &bull; sample response
          </p>
          <div className="mt-[10px] flex flex-col items-start gap-[10px]">
            <AssistantBubble>
              The sample publication is marked &ldquo;Abstract only&rdquo;. No full text is included
              in this example.
            </AssistantBubble>
            <SourceChip label="PMID 34123456" kind="publication" />
            <AssistantBubble>
              The sample study is marked &ldquo;Title only&rdquo;. A title alone cannot support an
              outcome summary.
            </AssistantBubble>
            <SourceChip label="NCT05123456" kind="study" />
          </div>
          <p className="mt-[14px] text-[12px] leading-5 text-ink-secondary">
            This example describes record availability, not medical findings.
          </p>
        </div>
        <div className="mt-auto pt-6">
          <p className="text-[12px] leading-5 text-ink-secondary">Suggested questions</p>
          <ul className="mt-[11px] flex flex-wrap gap-2">
            {SUGGESTIONS.map((suggestion) => (
              <li key={suggestion}>
                <Link
                  href="/publications"
                  className="inline-flex h-[26px] items-center rounded-md border border-line bg-surface px-3 text-[12px] leading-none text-ink hover:bg-subtle"
                >
                  {suggestion}
                </Link>
              </li>
            ))}
          </ul>
          <Composer placeholder="Ask about the sample dataset…" className="mt-[13px]" />
          <p className="mt-[14px] text-[12px] leading-[18px] text-ink-secondary">
            Responses are limited to the records and text available in this dataset.
          </p>
        </div>
      </section>
      <aside
        aria-label="Evidence used"
        className="min-h-[666px] rounded-xl border border-line bg-subtle p-6"
      >
        <h2 className="text-[18px] font-semibold leading-7 text-ink">Evidence used</h2>
        <p className="mt-[21px] text-[12px] leading-5 text-ink-secondary">
          2 sample records &bull; no medical claims
        </p>
        <div className="mt-[18px]">
          <EvidenceCard
            kind="publication"
            title="Sample publication record"
            chip="PMID 34123456"
            level="Text level: Abstract only"
            note="Only the sample abstract field is available."
          />
          <EvidenceCard
            kind="study"
            title="Sample study record"
            chip="NCT05123456"
            level="Text level: Title only"
            note="Only the sample title field is available."
          />
        </div>
        <p className="mt-[23px] text-[12px] leading-5 text-ink-secondary">
          Citations identify sample source records; they do not imply clinical validation.
        </p>
      </aside>
    </div>
  );
}
