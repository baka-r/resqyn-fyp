import type { Metadata } from 'next';
import Link from 'next/link';
import type {
  DashboardSummary,
  DatasetPreview,
  DiseaseSummary,
  EvidencePage,
  PublicationSummary,
  SavedRecord,
} from '@resqyn/shared';
import { Bars } from '@/components/dashboard/status-bars';
import { Greeting } from '@/components/overview/greeting';
import { changesToPublish, nextStep, withoutNote } from '@/components/overview/next-step';
import { TextLevelBadge, textLevelLabel } from '@/components/records/badges';
import { Page, PageHeader } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { Card } from '@/components/ui/card';
import { Bookmark, FileText, FlaskConical, Sparkle } from '@/components/ui/icons';
import { StatCard } from '@/components/ui/stat-card';
import { api, getCurrentUser } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatLongDate, formatNumber } from '@/lib/format';

export const metadata: Metadata = { title: 'Overview' };

const RECENT = 4;

export default async function OverviewPage() {
  const user = await getCurrentUser();
  const isAdmin = user.roles.includes('admin');
  const [summary, diseases, records, recent, preview] = await Promise.all([
    api<DashboardSummary>('/dashboard/summary'),
    api<DiseaseSummary[]>('/diseases'),
    api<SavedRecord[]>('/workspace'),
    api<EvidencePage<PublicationSummary>>(`/publications?page=1&pageSize=${RECENT}`),
    isAdmin ? api<DatasetPreview>('/admin/datasets/preview') : null,
  ]);

  const changes = preview ? changesToPublish(preview) : null;
  const unannotated = withoutNote(records).length;
  const step = nextStep({
    pendingLinks: preview?.pendingLinks ?? null,
    changes,
    records,
    formatCount: formatNumber,
  });
  const firstName = (user.displayName ?? '').trim().split(/\s+/)[0] || 'there';
  const today = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date());
  const dataset = summary.datasetVersion
    ? `Dataset ${summary.datasetVersion}, published ${formatLongDate(summary.datasetPublishedAt)}.`
    : 'No dataset has been published yet.';

  const needs = preview
    ? [
        {
          key: 'links',
          count: preview.pendingLinks,
          label: 'Links waiting for review',
          tone: 'warning' as const,
          action: 'Review',
          href: '/admin/link-review',
        },
        {
          key: 'changes',
          count: changes ?? 0,
          label: 'Changes ready to publish',
          tone: 'info' as const,
          action: 'See changes',
          href: '/admin/datasets',
        },
        {
          key: 'notes',
          count: unannotated,
          label: 'Saved records without a note',
          tone: 'neutral' as const,
          action: 'Add notes',
          href: '/workspace',
        },
      ].filter((row) => row.count > 0)
    : [];

  const lead = (
    <section
      aria-labelledby="next-heading"
      className="on-dark rounded-xl bg-nav p-5 md:flex md:items-center md:justify-between md:gap-8 md:p-7"
    >
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-clay">
          {preview && (preview.pendingLinks > 0 || changes)
            ? 'Do this next'
            : records.length > 0 && unannotated > 0
              ? 'Pick up where you left off'
              : 'Do this next'}
        </p>
        <h2
          id="next-heading"
          className="mt-2 break-words text-[20px] font-semibold leading-7 text-white md:text-[24px] md:leading-8"
        >
          {step.title}
        </h2>
        <p className="mt-2 max-w-[640px] text-[14px] leading-[22px] text-nav-text">{step.text}</p>
      </div>
      <Link
        href={step.href}
        className="mt-4 flex h-11 shrink-0 items-center justify-center rounded-md bg-canvas px-6 text-[14px] font-semibold text-ink hover:bg-white md:mt-0 md:min-w-[200px]"
      >
        {step.action}
      </Link>
    </section>
  );

  const topics = (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[16px] font-semibold leading-6 text-ink">Pilot topics</h2>
        <Link
          href="/discover"
          className={cn(buttonVariants({ variant: 'link', size: 'sm' }), 'max-md:hidden')}
        >
          Open Discover
        </Link>
      </div>
      {diseases.length > 0 ? (
        <div className="mt-2">
          <Bars
            items={diseases.map((disease) => ({
              key: disease.id,
              label: disease.name,
              count: disease.publicationCount,
              detail: `${formatNumber(disease.publicationCount)} papers · ${formatNumber(disease.studyCount)} studies`,
              tone: 'bg-brand',
            }))}
          />
        </div>
      ) : (
        <p className="mt-2 text-[13.5px] text-ink-secondary">No pilot topics yet.</p>
      )}
    </Card>
  );

  const identifier = (p: PublicationSummary) =>
    p.identifier ? `${p.identifier.label} ${p.identifier.value}` : 'No identifier';

  const latest = (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[16px] font-semibold leading-6 text-ink">Recent publications</h2>
        <Link href="/publications" className={buttonVariants({ variant: 'link', size: 'sm' })}>
          View all
        </Link>
      </div>
      {recent.items.length > 0 ? (
        <ul className="mt-2 divide-y divide-line">
          {recent.items.map((publication) => (
            <li key={publication.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-semibold leading-5 text-ink">
                  {publication.title}
                </p>
                <p className="text-[12px] leading-5 text-ink-secondary">
                  {identifier(publication)} · {publication.year ?? 'Year not reported'} ·{' '}
                  {textLevelLabel(publication.textLevel)}
                </p>
              </div>
              <Link
                href={`/publications?selected=${publication.id}`}
                aria-label={`Open ${publication.title}`}
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                Open
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[13.5px] text-ink-secondary">Nothing published yet.</p>
      )}
    </Card>
  );

  const facts: [string, string][] = [
    ['Publications', formatNumber(summary.publications)],
    ['Clinical studies', formatNumber(summary.studies)],
    ['Disease topics', formatNumber(diseases.length)],
    [
      'Latest publication year',
      summary.latestPublicationYear === null ? 'n/a' : String(summary.latestPublicationYear),
    ],
  ];

  return (
    <>
      <TopBar title="Overview" />
      <Page>
        <PageHeader
          title={<Greeting name={firstName} />}
          description={
            <>
              <span className="max-md:hidden">{today}. </span>
              {dataset}
            </>
          }
          actions={
            <Link
              href="/ask"
              className={cn(buttonVariants({ variant: 'outline' }), 'max-md:hidden')}
            >
              <Sparkle aria-hidden="true" className="size-4" />
              Ask Resqyn
            </Link>
          }
        />
        <div className="mt-4 flex flex-col gap-3 md:mt-5 md:gap-4">
          {lead}
          {preview ? (
            <>
              <div className="grid grid-cols-1 gap-3 md:gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <Card className="p-5 max-md:hidden">
                  <h2 className="text-[16px] font-semibold leading-6 text-ink">Needs you</h2>
                  {needs.length > 0 ? (
                    <ul className="mt-3 flex flex-col gap-2">
                      {needs.map((row) => (
                        <li
                          key={row.key}
                          className="flex items-center gap-4 rounded-md border border-line py-1.5 pl-3 pr-1.5"
                        >
                          <span className="min-w-12">
                            <Badge tone={row.tone}>{formatNumber(row.count)}</Badge>
                          </span>
                          <span className="min-w-0 flex-1 text-[13.5px] font-semibold text-ink">
                            {row.label}
                          </span>
                          <Link
                            href={row.href}
                            className={buttonVariants({ variant: 'outline', size: 'sm' })}
                          >
                            {row.action}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 text-[13.5px] text-ink-secondary">
                      Nothing is waiting for you.
                    </p>
                  )}
                </Card>
                <Card className="p-5 max-md:hidden">
                  <h2 className="text-[16px] font-semibold leading-6 text-ink">Dataset today</h2>
                  <dl className="mt-2 divide-y divide-line">
                    {facts.map(([label, value]) => (
                      <div key={label} className="flex justify-between gap-3 py-2 text-[13.5px]">
                        <dt className="text-ink-secondary">{label}</dt>
                        <dd className="font-semibold tabular-nums text-ink">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </Card>
              </div>
              <div className="grid grid-cols-2 gap-3 md:hidden">
                <StatCard
                  icon={<FileText className="size-5" />}
                  label="Publications"
                  value={formatNumber(summary.publications)}
                />
                <StatCard
                  icon={<FlaskConical className="size-5" />}
                  label="Clinical studies"
                  value={formatNumber(summary.studies)}
                />
              </div>
              <div className="grid grid-cols-1 items-start gap-3 md:gap-4 xl:grid-cols-2">
                {topics}
                <div className="min-w-0 max-md:hidden">{latest}</div>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
                <StatCard
                  icon={<FileText className="size-5" />}
                  label="Publications"
                  caption="Published records"
                  value={formatNumber(summary.publications)}
                />
                <StatCard
                  icon={<FlaskConical className="size-5" />}
                  label="Clinical studies"
                  caption="Registered studies"
                  value={formatNumber(summary.studies)}
                />
                <StatCard
                  className="max-md:hidden"
                  icon={<Bookmark className="size-5" />}
                  label="Saved records"
                  caption="Only you can see them"
                  value={formatNumber(records.length)}
                />
              </div>
              <div className="md:hidden">{topics}</div>
              <section aria-labelledby="recent-heading" className="max-md:hidden">
                <div className="flex items-center justify-between gap-3">
                  <h2 id="recent-heading" className="text-[16px] font-semibold leading-6 text-ink">
                    Recently published
                  </h2>
                  <Link
                    href="/publications"
                    className={buttonVariants({ variant: 'link', size: 'sm' })}
                  >
                    View all
                  </Link>
                </div>
                {recent.items.length > 0 ? (
                  <TableShell className="mt-1">
                    <Table>
                      <thead>
                        <tr>
                          <Th>Title</Th>
                          <Th className="w-[80px]">Year</Th>
                          <Th className="w-[160px]">Identifier</Th>
                          <Th className="w-[112px]">Text</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {recent.items.map((publication) => (
                          <Tr key={publication.id}>
                            <Td>
                              <Link
                                href={`/publications?selected=${publication.id}`}
                                className="hover:underline"
                              >
                                {publication.title}
                              </Link>
                            </Td>
                            <Td>{publication.year ?? 'Not reported'}</Td>
                            <Td>
                              <span className="block break-all font-semibold">
                                {identifier(publication)}
                              </span>
                              <span className="block text-[12px] leading-4 text-ink-secondary">
                                {publication.source}
                              </span>
                            </Td>
                            <Td>
                              <TextLevelBadge level={publication.textLevel} />
                            </Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  </TableShell>
                ) : (
                  <p className="mt-2 text-[13.5px] text-ink-secondary">Nothing published yet.</p>
                )}
              </section>
            </>
          )}
        </div>
      </Page>
    </>
  );
}
