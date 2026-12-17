import type { Metadata } from 'next';
import { NewConversationButton } from '@/components/ask/composer';
import { LimitStates } from '@/components/ask/limit-states';
import { Page } from '@/components/shell/page';
import { ScreenHeading } from '@/components/shell/screen-heading';
import { TopBar } from '@/components/shell/top-bar';
import { Badge } from '@/components/ui/badge';

export const metadata: Metadata = { title: 'Ask Resqyn limits' };

export default function AskLimitsPage() {
  return (
    <>
      <TopBar title="Ask Resqyn" actions={<NewConversationButton />} />
      <Page>
        <ScreenHeading
          title="Ask Resqyn"
          badge={<Badge>Sample limit states</Badge>}
          description="Clear boundaries when the dataset cannot support an answer."
        />
        <LimitStates />
      </Page>
    </>
  );
}
