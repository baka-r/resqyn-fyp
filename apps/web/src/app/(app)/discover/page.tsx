import type { Metadata } from 'next';
import Link from 'next/link';
import type { DiseaseSummary } from '@resqyn/shared';
import { DiseaseCard } from '@/components/discover/disease-card';
import { ExportLink, MobileExportLink } from '@/components/records/export-link';
import { Page, PageHeader } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { Button, buttonVariants } from '@/components/ui/button';
import { Info, Search, TriangleAlert } from '@/components/ui/icons';
import { StateCard } from '@/components/ui/state';
import { query } from '@/lib/api';
import { loadList, single, type SearchParams } from '@/lib/research';

export const metadata: Metadata = { title: 'Discover' };

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const q = single(await searchParams, 'q')?.trim() || undefined;
  const loaded = await loadList<DiseaseSummary[]>('/diseases', { q }, () => '/discover');
  const diseases = loaded.state === 'ok' ? loaded.data : [];
  const exportHref = `/api/export/diseases${query({ q })}`;

  return (
    <>
      <TopBar
        title="Discover"
        mobileAction={<MobileExportLink href={exportHref} label="Export" />}
      />
      <Page>
        <PageHeader
          title="Disease catalogue"
          description={
            <>
              Approved pilot topics
              <span className="max-md:hidden"> with linked publications and clinical studies</span>.
            </>
          }
          actions={
            <div className="hidden md:block">
              <ExportLink href={exportHref} label="Export" />
            </div>
          }
        />
        <form role="search" method="get" action="/discover" className="relative flex gap-2 md:mt-5">
          <label htmlFor="disease-search" className="sr-only">
            Search a disease name or synonym
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-secondary"
          />
          <input
            key={q ?? ''}
            id="disease-search"
            type="search"
            name="q"
            maxLength={200}
            defaultValue={q ?? ''}
            placeholder="Search a disease name or synonym"
            className="h-12 min-w-0 flex-1 rounded-md border border-line bg-surface pl-12 pr-3 text-[15px] text-ink placeholder:text-ink-secondary"
          />
          <Button type="submit" className="sr-only focus:not-sr-only focus:h-12 focus:px-4">
            Search
          </Button>
        </form>
        {q && diseases.length > 0 ? (
          <p role="status" className="mt-3 text-[13px] leading-5 text-ink-secondary">
            {diseases.length} pilot {diseases.length === 1 ? 'topic matches' : 'topics match'}{' '}
            &ldquo;
            {q}&rdquo;.{' '}
            <Link href="/discover" className="text-brand underline">
              Show all pilot topics
            </Link>
          </p>
        ) : null}
        {loaded.state === 'invalid' ? (
          <StateCard
            role="status"
            tone="warning"
            icon={<TriangleAlert className="size-6" />}
            title="This search cannot be used"
            className="mt-4"
          >
            Search with a shorter disease name or synonym.
          </StateCard>
        ) : null}
        {loaded.state === 'ok' && q && diseases.length === 0 ? (
          <StateCard
            role="status"
            tone="info"
            icon={<Info className="size-6" />}
            title={`“${q}” is not in the pilot`}
            className="mt-4"
            action={
              <Link href="/discover" className={buttonVariants({ variant: 'outline' })}>
                Show all pilot topics
              </Link>
            }
          >
            No pilot topic matches this name or synonym. That does not mean research on it does not
            exist.
          </StateCard>
        ) : null}
        {diseases.length > 0 ? (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
            {diseases.map((disease) => (
              <DiseaseCard key={disease.id} disease={disease} />
            ))}
          </div>
        ) : null}
        <aside
          aria-label="Topics outside the pilot"
          className="mt-4 flex gap-3 rounded-xl bg-info-bg p-4 text-info"
        >
          <Info aria-hidden="true" className="size-5 shrink-0" />
          <p className="text-[13.5px] leading-5">
            <span className="font-semibold">Not listed here?</span> A topic outside the pilot is
            shown as &lsquo;not in pilot&rsquo;. That does not mean research on it does not exist.
          </p>
        </aside>
      </Page>
    </>
  );
}
