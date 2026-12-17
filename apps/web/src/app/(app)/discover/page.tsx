import type { Metadata } from 'next';
import Link from 'next/link';
import type { DiseaseSummary } from '@resqyn/shared';
import { DiseaseCard } from '@/components/discover/disease-card';
import { Page, PageTitle } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api, query } from '@/lib/api';
import { cn } from '@/lib/cn';

export const metadata: Metadata = { title: 'Discover' };

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const diseases = await api<DiseaseSummary[]>(`/diseases${query({ q })}`);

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
        <form role="search" method="get" className="mt-5">
          <label htmlFor="disease-search" className="sr-only">
            Search a disease name or synonym
          </label>
          <Input
            id="disease-search"
            type="search"
            name="q"
            defaultValue={q ?? ''}
            placeholder="Search a disease name or synonym"
            className="h-9 rounded-[10px]"
          />
        </form>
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
        {diseases.length === 0 ? (
          <p role="status" className="mt-6 text-[14px] text-ink-secondary">
            No approved topic matches &ldquo;{q}&rdquo;. Try another name or synonym.
          </p>
        ) : null}
      </Page>
    </>
  );
}
