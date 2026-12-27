'use client';

import { Page, PageTitle } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { Button } from '@/components/ui/button';

/**
 * Shown when a page could not be loaded. It is deliberately different from an empty result: a
 * failed request says nothing about which records exist.
 */
export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <TopBar title="Something went wrong" />
      <Page>
        <div role="alert">
          <PageTitle
            title="This page could not be loaded"
            description="The request failed, so no records are shown. Your address and filters are unchanged."
          />
        </div>
        <Button className="mt-5" onClick={() => retry()}>
          Try again
        </Button>
      </Page>
    </>
  );
}
