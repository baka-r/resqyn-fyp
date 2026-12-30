import type { Metadata } from 'next';
import { NewConversationButton } from '@/components/ask/composer';
import { SampleConversation } from '@/components/ask/sample-conversation';
import { Page, PageHeader } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { Badge } from '@/components/ui/badge';

export const metadata: Metadata = { title: 'Ask Resqyn' };

export default function AskPage() {
  return (
    <>
      <TopBar title="Ask Resqyn" mobileAction={<NewConversationButton icon />} />
      <Page>
        <PageHeader
          title="Ask Resqyn"
          badge={<Badge tone="warning">Sample conversation</Badge>}
          mobileHeading={false}
          description={
            <span className="max-md:hidden">
              Explore the records behind each response. Research information only.
            </span>
          }
          actions={
            <div className="hidden md:block">
              <NewConversationButton />
            </div>
          }
        />
        <SampleConversation />
      </Page>
    </>
  );
}
