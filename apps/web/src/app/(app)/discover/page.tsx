import type { Metadata } from 'next';
import Link from 'next/link';
import type { DiseaseSummary } from '@resqyn/shared';
import { DiseaseCard } from '@/components/discover/disease-card';
import { Page, PageTitle } from '@/components/shell/page';
import { StatusNote } from '@/components/shell/status-note';
import { TopBar } from '@/components/shell/top-bar';
import { buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { query } from '@/lib/api';
import { cn } from '@/lib/cn';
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

  return (
    <>
      <TopBar
        title="Discover"
        actions={
          <>
            <a
              href={`/api/export/diseases${query({ q })}`}
              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
            >
              Export
            </a>
            <Link href="/discover" className={cn(buttonVariants({ size: 'sm' }))}>
              New search
            </Link>
          </>
        }
      />
      <Page>
        <PageTitle
          title="Disease catalogue"
          description="Approved pilot topics with linked publications and clinical studies."
        />
        <form role="search" method="get" action="/discover" className="mt-5">
          <label htmlFor="disease-search" className="sr-only">
            Search a disease name or synonym
          </label>
          <Input
            key={q ?? ''}
            id="disease-search"
            type="search"
            name="q"
            maxLength={200}
            defaultValue={q ?? ''}
            placeholder="Search a disease name or synonym"
            className="h-9 rounded-[10px]"
          />
        </form>
        {q && diseases.length > 0 ? (
          <p role="status" className="mt-3 text-[13px] leading-5 text-ink-secondary">
            {diseases.length} pilot {diseases.length === 1 ? 'topic matches' : 'topics match'}{' '}
            &ldquo;
            {q}&rdquo;.
          </p>
        ) : null}
        {loaded.state === 'invalid' ? (
          <StatusNote title="This search cannot be used" tone="warning" className="mt-5">
            Search with a shorter disease name or synonym.
          </StatusNote>
        ) : null}
        {loaded.state === 'ok' && q && diseases.length === 0 ? (
          <StatusNote title={`“${q}” is not in the pilot`} tone="info" className="mt-5">
            <p>
              No pilot topic matches this name or synonym. That does not mean research on it does
              not exist.
            </p>
            <Link
              href="/discover"
              className={cn(buttonVariants({ variant: 'outline', size: 'md' }), 'mt-3')}
            >
              Show all pilot topics
            </Link>
          </StatusNote>
        ) : null}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {diseases.map((disease) => (
            <DiseaseCard key={disease.id} disease={disease} />
          ))}
          <aside className="rounded-xl bg-info-bg p-4 text-info">
            <h2 className="text-[14px] font-semibold leading-5">Not listed here?</h2>
            <p className="mt-[10px] text-[13px] leading-[19px]">
              A topic outside the pilot is shown as &lsquo;not in pilot&rsquo;. That does not mean
              research on it does not exist.
            </p>
          </aside>
        </div>
      </Page>
    </>
  );
}
