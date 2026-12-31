import type { Metadata } from 'next';
import type { DiseaseSummary } from '@resqyn/shared';
import { AskChat } from '@/components/ask/ask-chat';
import { NewConversationButton } from '@/components/ask/composer';
import { Page, PageHeader } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { api } from '@/lib/api';
import { single, type SearchParams } from '@/lib/research';

export const metadata: Metadata = { title: 'Ask Resqyn' };

export default async function AskPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const requested = single(await searchParams, 'disease');
  const diseases = (await api<DiseaseSummary[]>('/diseases'))
    .filter((disease) => disease.inPilot)
    .map((disease) => ({ slug: disease.slug, name: disease.name }));
  return (
    <>
      <TopBar title="Ask Resqyn" mobileAction={<NewConversationButton icon />} />
      <Page>
        <PageHeader
          title="Ask Resqyn"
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
        <AskChat
          diseases={diseases}
          initialDisease={diseases.some((d) => d.slug === requested) ? requested! : ''}
        />
      </Page>
    </>
  );
}
