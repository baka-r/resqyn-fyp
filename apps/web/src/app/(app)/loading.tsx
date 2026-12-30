/** Placeholder while a signed-in page is being rendered on the server. */
export default function Loading() {
  return (
    <>
      <div aria-hidden="true" className="h-[60px] shrink-0 bg-nav md:hidden" />
      <div
        aria-hidden="true"
        className="hidden h-16 shrink-0 border-b border-line bg-surface md:block"
      />
      <div className="px-5 pt-5 md:px-6 md:pt-7 lg:px-8">
        <p role="status" className="sr-only">
          Loading…
        </p>
        <div aria-hidden="true" className="flex animate-pulse flex-col gap-4">
          <div className="h-8 w-64 max-w-full rounded-md bg-muted" />
          <div className="h-4 w-96 max-w-full rounded-md bg-muted" />
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="h-16 rounded-xl border border-line bg-surface" />
          ))}
        </div>
      </div>
    </>
  );
}
