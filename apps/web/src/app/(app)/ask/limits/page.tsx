import type { Metadata } from 'next';
import { LimitStates } from '@/components/ask/limit-states';
import { Page, PageHeader } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';

export const metadata: Metadata = { title: 'Ask Resqyn limits' };

export default function AskLimitsPage() {
  return (
    <>
      <TopBar title="Limits" parent={{ label: 'Ask Resqyn', href: '/ask' }} back="/ask" />
      <Page>
        <PageHeader
          title="What Ask Resqyn cannot answer"
          mobileHeading={false}
          description={
            <span className="max-md:hidden">
              Clear boundaries when the dataset cannot support an answer.
            </span>
          }
        />
        <LimitStates />
      </Page>
    </>
  );
}
