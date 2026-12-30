import Link from 'next/link';
import { Page } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { buttonVariants } from '@/components/ui/button';
import { Info } from '@/components/ui/icons';
import { StateCard } from '@/components/ui/state';

export default function TopicNotFound() {
  return (
    <>
      <TopBar
        title="Not in the pilot"
        parent={{ label: 'Discover', href: '/discover' }}
        back="/discover"
      />
      <Page>
        <StateCard
          tone="info"
          headingLevel={1}
          icon={<Info className="size-6" />}
          title="This topic is not in the pilot"
          action={
            <Link href="/discover" className={buttonVariants({ variant: 'outline' })}>
              Back to Discover
            </Link>
          }
        >
          It is not one of the approved pilot topics. That does not mean research on it does not
          exist.
        </StateCard>
      </Page>
    </>
  );
}
