import type { Metadata } from 'next';
import { NewConversationButton } from '@/components/ask/composer';
import { LimitStates } from '@/components/ask/limit-states';
import { Page, PageHeader } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { Badge } from '@/components/ui/badge';

export const metadata: Metadata = { title: 'Ask Resqyn limits' };

export default function AskLimitsPage() {
  return (
    <>
      <TopBar
        title="Limits"
        parent={{ label: 'Ask Resqyn', href: '/ask' }}
        back="/ask"
        mobileAction={<NewConversationButton icon />}
      />
      <Page>
        <PageHeader
          title="Ask Resqyn"
          badge={<Badge tone="warning">Sample limit states</Badge>}
          mobileHeading={false}
          description={
            <span className="max-md:hidden">
              Clear boundaries when the dataset cannot support an answer.
            </span>
          }
          actions={
            <div className="hidden md:block">
              <NewConversationButton />
            </div>
          }
        />
        <LimitStates />
      </Page>
    </>
  );
}
