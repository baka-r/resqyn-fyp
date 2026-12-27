import Link from 'next/link';
import { Page, PageTitle } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { buttonVariants } from '@/components/ui/button';

export default function TopicNotFound() {
  return (
    <>
      <TopBar title="Not in the pilot" parent={{ label: 'Discover', href: '/discover' }} />
      <Page>
        <PageTitle
          title="This topic is not in the pilot"
          description="It is not one of the approved pilot topics. That does not mean research on it does not exist."
        />
        <Link href="/discover" className={`${buttonVariants({ size: 'md' })} mt-5`}>
          Back to Discover
        </Link>
      </Page>
    </>
  );
}
