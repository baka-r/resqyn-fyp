import {
  RECORD_CAP,
  type DashboardSummary,
  DiseaseSummary,
  Page,
  PublicationSummary,
  SavedRecord,
  StudySummary,
} from '@resqyn/shared';
import { api, ApiError, query } from '@/lib/api';
import { toCsv } from '@/lib/csv';

/** Enough pages of 100 for every record the pilot can hold, so an export is never cut short. */
const MAX_PAGES = RECORD_CAP / 100;

async function allPages<T>(path: string, params: Record<string, string>): Promise<T[]> {
  const rows: T[] = [];
  let version: string | undefined;
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await api<Page<T> & { datasetVersion?: { label: string } | null }>(
      `${path}${query({ ...params, version, page, pageSize: 100 })}`,
    );
    // Later pages must come from the same dataset as the first.
    version = result.datasetVersion?.label;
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
  for (const key of ['page', 'selected', 'version', 'notice']) delete filters[key];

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
  if (kind === 'publications' || kind === 'studies') {
    try {
      return await exportRecords(kind, filters);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      return Response.json({ message: error.message }, { status: error.status });
    }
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
  if (kind === 'saved') {
    // The signed-in user's own saved records, with their own notes.
    const records = await api<SavedRecord[]>('/workspace');
    return csvResponse(
      'saved-records',
      toCsv(
        ['Type', 'Title', 'Identifier', 'Saved', 'Private note'],
        records.map((r) => [
          r.kind === 'publication' ? 'Publication' : 'Study',
          r.title,
          r.subtitle,
          r.savedAt,
          r.notes[0]?.body,
        ]),
      ),
    );
  }
  return Response.json({ message: 'Unknown export' }, { status: 404 });
}

async function exportRecords(
  kind: 'publications' | 'studies',
  filters: Record<string, string>,
): Promise<Response> {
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
  const rows = await allPages<StudySummary>('/studies', filters);
  return csvResponse(
    'studies',
    toCsv(
      ['NCT ID', 'Title', 'Phase', 'Status', 'Type', 'Start date', 'Source'],
      rows.map((s) => [
        s.nctId,
        s.title,
        s.phase.label,
        s.status.label,
        s.type.label,
        s.startOn,
        s.source,
      ]),
    ),
  );
}
