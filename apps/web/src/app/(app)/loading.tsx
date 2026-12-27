import { Page } from '@/components/shell/page';

/** Placeholder while a signed-in page is being rendered on the server. */
export default function Loading() {
  return (
    <>
      <div className="h-[51px] shrink-0 border-b border-line bg-surface" />
      <Page>
        <p role="status" className="sr-only">
          Loading…
        </p>
        <div aria-hidden="true" className="flex animate-pulse flex-col gap-4">
          <div className="h-8 w-64 rounded-md bg-muted" />
          <div className="h-4 w-96 max-w-full rounded-md bg-muted" />
          <div className="h-64 rounded-xl border border-line bg-subtle" />
        </div>
      </Page>
    </>
  );
}
