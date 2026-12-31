import Link from 'next/link';
import type { ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { Info, Shield, TriangleAlert } from '@/components/ui/icons';

function Limit({
  icon: Icon,
  tone,
  title,
  children,
}: {
  icon: typeof Info;
  tone: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <div className="flex items-center gap-3">
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-md ${tone}`}>
          <Icon aria-hidden="true" className="size-5" />
        </span>
        <h2 className="text-[16px] font-semibold leading-6 text-ink">{title}</h2>
      </div>
      <p className="mt-3 text-[14px] leading-[22px] text-ink">{children}</p>
    </section>
  );
}

/** S09: what Ask Resqyn refuses, and what it says when the records are not enough. */
export function LimitStates() {
  return (
    <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Limit icon={Shield} tone="bg-info-bg text-info" title="No medical advice">
        It will not diagnose, recommend a treatment or a dose, or judge your symptoms. Speak to a
        qualified clinician, and contact emergency services if something is urgent.
      </Limit>
      <Limit icon={TriangleAlert} tone="bg-warning-bg text-warning" title="Not enough evidence">
        If the retrieved records do not support an answer, it says so. That does not mean no
        evidence exists elsewhere.
      </Limit>
      <Limit icon={Info} tone="bg-muted text-ink" title="Only this dataset">
        It covers the pilot diseases only. Study records hold registration details such as title,
        phase and status, not results, and publications are read from their abstracts.
      </Limit>
      <Limit icon={Info} tone="bg-muted text-ink" title="It can still be wrong">
        Written sentences come from an AI model. Every one cites a record: open the source before
        you rely on it.
      </Limit>
      <div className="lg:col-span-2">
        <Link href="/ask" className={buttonVariants({ variant: 'outline' })}>
          Back to Ask Resqyn
        </Link>
      </div>
    </div>
  );
}
