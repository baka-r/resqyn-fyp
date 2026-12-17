import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { DiseaseProfile } from '@resqyn/shared';
import { CountList } from '@/components/disease/count-list';
import { ProfileTabs } from '@/components/disease/profile-tabs';
import { RecentPublications } from '@/components/disease/recent-publications';
import { Page, PageTitle } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { StatCard } from '@/components/ui/stat-card';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatDate, formatNumber } from '@/lib/format';

async function loadProfile(slug: string): Promise<DiseaseProfile> {
  try {
    return await api<DiseaseProfile>(`/diseases/${encodeURIComponent(slug)}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const profile = await loadProfile(slug);
  return { title: profile.name };
}

export default async function DiseaseProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const d = await loadProfile(slug);
  const publicationsHref = `/publications?disease=${encodeURIComponent(d.slug)}`;
  const studiesHref = `/studies?disease=${encodeURIComponent(d.slug)}`;
  const also = d.synonyms.slice(0, 3).join(', ');
  const meta = [
    also ? `Also known as ${also}` : null,
    d.sources.length > 0 ? `Sources: ${d.sources.join(', ')}` : null,
    d.retrievedAt ? `Retrieved ${formatDate(d.retrievedAt)}` : null,
    d.datasetVersion ? `Dataset ${d.datasetVersion}` : null,
  ].filter(Boolean);

  const overview =
    d.recentPublications.length > 0 ? (
      <section aria-labelledby="recent-heading">
        <div className="flex items-center justify-between">
          <h2 id="recent-heading" className="text-[15px] font-semibold leading-5 text-ink">
            Recent publications
          </h2>
          <Link
            href={publicationsHref}
            className={cn(buttonVariants({ variant: 'ghost', size: 'md' }), 'h-[30px] px-3')}
          >
            View all publications
          </Link>
        </div>
        <div className="mt-[18px]">
          <RecentPublications items={d.recentPublications} />
        </div>
      </section>
    ) : (
      <p role="status" className="text-[14px] text-ink-secondary">
        No publications are linked to this topic yet. Linked records appear here after an import has
        been validated and its disease links approved.
      </p>
    );

  const publicationsTab = (
    <div className="grid gap-4 md:grid-cols-2">
      <CountList
        title="Publications by text level"
        items={d.coverage.textLevels}
        empty="No publications are linked to this topic yet."
      />
      <div className="flex flex-col items-start gap-3 rounded-xl border border-line p-4">
        <h3 className="text-[14px] font-semibold leading-5 text-ink">Browse and filter</h3>
        <p className="text-[13px] leading-5 text-ink-secondary">
          {formatNumber(d.publicationCount)} published publication records are linked to this topic.
        </p>
        <Link href={publicationsHref} className={buttonVariants({ size: 'md' })}>
          View all publications
        </Link>
      </div>
    </div>
  );

  const studiesTab = (
    <div className="grid gap-4 md:grid-cols-3">
      <CountList
        title="Studies by status"
        items={d.coverage.studyStatuses}
        empty="No studies are linked to this topic yet."
      />
      <CountList
        title="Studies by phase"
        items={d.coverage.studyPhases}
        empty="No studies are linked to this topic yet."
      />
      <div className="flex flex-col items-start gap-3 rounded-xl border border-line p-4">
        <h3 className="text-[14px] font-semibold leading-5 text-ink">Browse and filter</h3>
        <p className="text-[13px] leading-5 text-ink-secondary">
          {formatNumber(d.studyCount)} registered studies are linked to this topic. Counts describe
          registrations, not outcomes.
        </p>
        <Link href={studiesHref} className={buttonVariants({ size: 'md' })}>
          View all studies
        </Link>
      </div>
    </div>
  );

  const coverageTab = (
    <div className="flex flex-col gap-4">
      <TableShell>
        <Table>
          <thead>
            <tr>
              <Th>Source</Th>
              <Th className="w-[160px]">Publications</Th>
              <Th className="w-[160px]">Studies</Th>
            </tr>
          </thead>
          <tbody>
            {d.coverage.sources.map((source) => (
              <Tr key={source.code}>
                <Td>{source.name}</Td>
                <Td>{formatNumber(source.publications)}</Td>
                <Td>{formatNumber(source.studies)}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </TableShell>
      <div className="grid gap-4 md:grid-cols-2">
        <CountList
          title="Text available"
          items={d.coverage.textLevels}
          empty="No publications linked yet."
        />
        <section aria-label="Identifiers" className="rounded-xl border border-line p-4">
          <h3 className="text-[14px] font-semibold leading-5 text-ink">Reference identifiers</h3>
          <ul className="mt-3 flex flex-col gap-2 text-[13px] leading-5">
            {d.identifiers.map((id) => (
              <li key={`${id.type}-${id.value}`} className="flex justify-between gap-4">
                <span className="text-ink-secondary">{id.type}</span>
                <span className="text-ink">{id.value}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <p className="text-[12.5px] leading-[18px] text-ink-secondary">
        Counts include published records whose link to this topic has been approved. Records waiting
        for review are not counted.
      </p>
    </div>
  );

  return (
    <>
      <TopBar
        title={d.name}
        parent={{ label: 'Discover', href: '/discover' }}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled
              title="Saving topics is not part of the first release"
            >
              Save topic
            </Button>
            <Link
              href={`/ask?disease=${encodeURIComponent(d.slug)}`}
              className={buttonVariants({ size: 'sm' })}
            >
              Ask Resqyn
            </Link>
          </>
        }
      />
      <Page>
        <PageTitle
          title={d.name}
          badge={d.inPilot ? <Badge tone="success">In pilot</Badge> : undefined}
          description={<span className="text-[13px] leading-5">{meta.join(' \u00b7 ')}</span>}
        />
        <div className="mt-4 grid grid-cols-1 items-start gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Publications"
            value={formatNumber(d.publicationCount)}
            caption="Published records linked to this topic"
            trend={d.publicationsByYear.map((p) => p.count)}
          />
          <StatCard
            label="Clinical studies"
            value={formatNumber(d.studyCount)}
            caption="Registered studies linked to this topic"
            trend={d.studiesByYear.map((p) => p.count)}
          />
          <StatCard
            label="Latest publication year"
            value={d.latestPublicationYear ?? 'n/a'}
            caption="From source dates in the dataset"
          />
          <StatCard
            label="Dataset version"
            value={d.datasetVersion ?? 'n/a'}
            caption={
              d.datasetPublishedAt
                ? `Validated import, ${formatDate(d.datasetPublishedAt)}`
                : 'No validated import yet'
            }
          />
        </div>
        <ProfileTabs
          overview={overview}
          publications={publicationsTab}
          studies={studiesTab}
          coverage={coverageTab}
        />
      </Page>
    </>
  );
}
