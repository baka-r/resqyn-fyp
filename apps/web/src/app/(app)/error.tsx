'use client';

import { useTransition } from 'react';
import { Page } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { Button } from '@/components/ui/button';
import { TriangleAlert } from '@/components/ui/icons';
import { StateCard } from '@/components/ui/state';

/**
 * Shown when a page could not be loaded. It is deliberately different from an empty result: a
 * failed request says nothing about which records exist.
 */
export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  const [retrying, startRetry] = useTransition();
  return (
    <>
      <TopBar title="Something went wrong" />
      <Page>
        <StateCard
          role="alert"
          tone="danger"
          headingLevel={1}
          icon={<TriangleAlert className="size-6" />}
          title="This page could not be loaded"
          action={
            <Button disabled={retrying} onClick={() => startRetry(() => retry())}>
              {retrying ? 'Retrying…' : 'Try again'}
            </Button>
          }
        >
          The request failed, so no records are shown. Your address and filters are unchanged.
        </StateCard>
      </Page>
    </>
  );
}
