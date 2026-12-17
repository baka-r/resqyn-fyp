import type {
  DashboardSummary,
  DiseaseSummary,
  Page,
  PublicationSummary,
  StudySummary,
} from '@resqyn/shared';
import { api, query } from '@/lib/api';
import { toCsv } from '@/lib/csv';

const MAX_PAGES = 20; // 20 x 100 = at most 2,000 rows per export

async function allPages<T>(path: string, params: Record<string, string>): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await api<Page<T>>(`${path}${query({ ...params, page, pageSize: 100 })}`);
    rows.push(...result.items);
    if (rows.length >= result.total || result.items.length === 0) break;
  }
  return rows;
}

function csvResponse(name: string, body: string): Response {
  return new Response(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="resqyn-${name}-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}

/** CSV export of the list the visitor is looking at (same filters), for the signed-in user. */
export async function GET(request: Request, context: { params: Promise<{ kind: string }> }) {
  const { kind } = await context.params;
  const filters = Object.fromEntries(new URL(request.url).searchParams.entries());
  delete filters['page'];
  delete filters['selected'];

  if (kind === 'diseases') {
    const diseases = await api<DiseaseSummary[]>(`/diseases${query(filters)}`);
    return csvResponse(
      'diseases',
      toCsv(
        ['Disease', 'In pilot', 'Synonyms', 'Publications', 'Studies', 'Source data retrieved'],
        diseases.map((d) => [
          d.name,
          d.inPilot ? 'yes' : 'no',
          d.synonyms.join('; '),
          d.publicationCount,
          d.studyCount,
          d.retrievedAt,
        ]),
      ),
    );
  }
  if (kind === 'publications') {
    const rows = await allPages<PublicationSummary>('/publications', filters);
    return csvResponse(
      'publications',
      toCsv(
        ['Title', 'Year', 'Identifier type', 'Identifier', 'Source', 'Text level'],
        rows.map((p) => [
          p.title,
          p.year,
          p.identifier?.label,
          p.identifier?.value,
          p.source,
          p.textLevel,
        ]),
      ),
    );
  }
  if (kind === 'studies') {
    const rows = await allPages<StudySummary>('/studies', filters);
    return csvResponse(
      'studies',
      toCsv(
        ['NCT ID', 'Title', 'Phase', 'Status', 'Type', 'Start date'],
        rows.map((s) => [s.nctId, s.title, s.phase.label, s.status.label, s.type.label, s.startOn]),
      ),
    );
  }
  if (kind === 'dashboard') {
    const d = await api<DashboardSummary>('/dashboard/summary');
    const rows: unknown[][] = [
      ['Publications', 'total', d.publications],
      ['Studies', 'total', d.studies],
      ...d.publicationsByYear.map((p) => ['Publications by year', p.year, p.count]),
      ...d.studyStatuses.map((s) => ['Study status', s.label, s.count]),
    ];
    return csvResponse('dashboard', toCsv(['Measure', 'Group', 'Count'], rows));
  }
  return Response.json({ message: 'Unknown export' }, { status: 404 });
}
