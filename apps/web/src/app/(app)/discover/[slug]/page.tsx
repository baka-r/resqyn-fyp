import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { DiseaseCoverage, DiseaseProfile } from '@resqyn/shared';
import { CountList } from '@/components/disease/count-list';
import { CoveragePanel } from '@/components/disease/coverage-panel';
import { RecentStudies } from '@/components/disease/recent-studies';
import { ProfileTabs } from '@/components/disease/profile-tabs';
import { RecentPublications } from '@/components/disease/recent-publications';
import { Page, PageHeader } from '@/components/shell/page';
import { StatusNote } from '@/components/shell/status-note';
import { TopBar } from '@/components/shell/top-bar';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { ChartColumn, FileText, FlaskConical, Layers, Sparkle } from '@/components/ui/icons';
import { StatCard } from '@/components/ui/stat-card';
import { cn } from '@/lib/cn';
import { api, ApiError, query } from '@/lib/api';
import { formatDate, formatNumber } from '@/lib/format';
import { single, type SearchParams } from '@/lib/research';

async function loadProfile(slug: string): Promise<DiseaseProfile> {
  try {
    return await api<DiseaseProfile>(`/diseases/${encodeURIComponent(slug)}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

/** Coverage of the same dataset version as the rest of the page; null if it could not be read. */
async function loadCoverage(slug: string, version: string | null): Promise<DiseaseCoverage | null> {
  try {
    return await api<DiseaseCoverage>(
      `/diseases/${encodeURIComponent(slug)}/coverage${query({ version })}`,
    );
  } catch (error) {
    if (error instanceof ApiError && error.code === 'dataset_version_superseded') {
      redirect(`/discover/${encodeURIComponent(slug)}?tab=coverage`);
    }
    if (error instanceof ApiError) return null;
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

const TABS = ['overview', 'publications', 'studies', 'coverage'] as const;

export default async function DiseaseProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { slug } = await params;
  const requestedTab = single(await searchParams, 'tab');
  const tab = TABS.find((name) => name === requestedTab) ?? 'overview';
  const d = await loadProfile(slug);
  const coverage = await loadCoverage(d.slug, d.datasetVersion);
  const publicationsHref = `/publications?disease=${encodeURIComponent(d.slug)}`;
  const studiesHref = `/studies?disease=${encodeURIComponent(d.slug)}`;
  const also = d.synonyms.slice(0, 3).join(', ');
  const meta = [
    also ? `Also known as ${also}` : null,
    d.sources.length > 0 ? `Sources: ${d.sources.join(', ')}` : null,
    d.retrievedAt ? `Retrieved ${formatDate(d.retrievedAt)}` : null,
    d.datasetVersion ? `Dataset ${d.datasetVersion}` : null,
  ].filter(Boolean);

  const noPublications = (
    <StatusNote title="No published publications for this topic">
      Linked records appear here after an import has been validated, its disease links approved and
      a dataset published.
    </StatusNote>
  );

  const viewAll = (href: string, label: string) => (
    <Link href={href} className={buttonVariants({ variant: 'link', size: 'sm' })}>
      {label}
    </Link>
  );

  const publicationsSection = (heading: string) =>
    d.recentPublications.length > 0 ? (
      <section aria-label={heading}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold leading-5 text-ink">{heading}</h2>
          {viewAll(publicationsHref, 'View all publications')}
        </div>
        <div className="mt-[18px]">
          <RecentPublications items={d.recentPublications} disease={d.slug} />
        </div>
      </section>
    ) : (
      noPublications
    );

  const publicationsTab = (
    <div className="flex flex-col gap-4">
      {publicationsSection(
        `Latest ${d.recentPublications.length} of ${formatNumber(d.publicationCount)} publications`,
      )}
      <CountList
        title="Publications by text level"
        items={d.coverage.textLevels}
        empty="No publications are linked to this topic yet."
      />
    </div>
  );

  const studiesTab = (
    <div className="flex flex-col gap-4">
      {d.recentStudies.length > 0 ? (
        <section aria-label="Latest studies">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold leading-5 text-ink">
              Latest {d.recentStudies.length} of {formatNumber(d.studyCount)} registered studies
            </h2>
            {viewAll(studiesHref, 'View all studies')}
          </div>
          <div className="mt-[18px]">
            <RecentStudies items={d.recentStudies} disease={d.slug} />
          </div>
        </section>
      ) : (
        <StatusNote title="No published study registrations for this topic">
          Linked registrations appear here after they are published.
        </StatusNote>
      )}
      <div className="grid gap-4 md:grid-cols-2">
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
      </div>
      <p className="text-[12px] leading-[18px] text-ink-secondary">
        Counts describe registrations, not outcomes.
      </p>
    </div>
  );

  const coverageTab = (
    <div className="flex flex-col gap-4">
      {coverage ? (
        <CoveragePanel coverage={coverage} />
      ) : (
        <StatusNote title="Coverage could not be loaded" tone="warning">
          The coverage request failed. This says nothing about what the dataset holds. Reload the
          page to try again.
        </StatusNote>
      )}
      <section aria-label="Identifiers" className="rounded-xl border border-line bg-surface p-4">
        <h3 className="text-[14px] font-semibold leading-5 text-ink">Reference identifiers</h3>
        {d.identifiers.length > 0 ? (
          <ul className="mt-3 flex flex-col gap-2 text-[13px] leading-5">
            {d.identifiers.map((id) => (
              <li key={`${id.type}-${id.value}`} className="flex justify-between gap-4">
                <span className="text-ink-secondary">{id.type}</span>
                <span className="text-ink">{id.value}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-[13px] text-ink-secondary">None recorded.</p>
        )}
      </section>
    </div>
  );

  const ask = (
    <Link
      href={`/ask?disease=${encodeURIComponent(d.slug)}`}
      className={cn(buttonVariants(), 'max-md:w-full')}
    >
      <Sparkle aria-hidden="true" className="size-4" />
      Ask about this topic
    </Link>
  );

  return (
    <>
      <TopBar title={d.name} parent={{ label: 'Discover', href: '/discover' }} back="/discover" />
      <Page>
        <PageHeader
          title={d.name}
          badge={d.inPilot ? <Badge tone="success">In pilot</Badge> : undefined}
          description={<span className="text-[13px] leading-5">{meta.join(' \u00b7 ')}</span>}
          actions={<div className="max-md:w-full max-md:[&>a]:w-full">{ask}</div>}
        />
        {tab === 'coverage' ? null : (
          <div className="mt-4 grid grid-cols-2 items-stretch gap-3 md:gap-4 xl:grid-cols-4">
            <StatCard
              icon={<FileText className="size-5" />}
              label="Publications"
              value={formatNumber(d.publicationCount)}
              caption="Published records"
            />
            <StatCard
              icon={<FlaskConical className="size-5" />}
              label="Clinical studies"
              value={formatNumber(d.studyCount)}
              caption="Registered studies"
            />
            <StatCard
              className="max-md:hidden"
              icon={<ChartColumn className="size-5" />}
              label="Latest year"
              value={d.latestPublicationYear ?? 'Not reported'}
              caption="From source dates"
            />
            <StatCard
              className="max-md:hidden"
              icon={<Layers className="size-5" />}
              label="Dataset"
              value={d.datasetVersion ?? 'n/a'}
              caption={
                d.datasetPublishedAt
                  ? `Validated ${formatDate(d.datasetPublishedAt)}`
                  : 'No validated import yet'
              }
            />
          </div>
        )}
        <ProfileTabs
          initial={tab}
          overview={publicationsSection('Recent publications')}
          publications={publicationsTab}
          studies={studiesTab}
          coverage={coverageTab}
        />
      </Page>
    </>
  );
}
