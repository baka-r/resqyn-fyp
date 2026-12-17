import type { Metadata } from 'next';
import { NewConversationButton } from '@/components/ask/composer';
import { SampleConversation } from '@/components/ask/sample-conversation';
import { Page } from '@/components/shell/page';
import { ScreenHeading } from '@/components/shell/screen-heading';
import { TopBar } from '@/components/shell/top-bar';
import { Badge } from '@/components/ui/badge';

export const metadata: Metadata = { title: 'Ask Resqyn' };

export default function AskPage() {
  return (
    <>
      <TopBar title="Ask Resqyn" actions={<NewConversationButton />} />
      <Page>
        <ScreenHeading
          title="Ask Resqyn"
          badge={<Badge>Sample conversation</Badge>}
          description="Explore the records behind each response. Research information only."
        />
        <SampleConversation />
      </Page>
    </>
  );
}
