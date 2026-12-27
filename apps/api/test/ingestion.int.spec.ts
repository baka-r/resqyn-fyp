/** PB-16 duplicate prevention and PB-17 ingestion monitoring, against the real schema. */
import { randomUUID } from 'node:crypto';
import type { ImportRunError, ImportRunSummary, Page } from '@resqyn/shared';
import { PgImportStore } from '../../../workers/src/persistence/pg-store.js';
import { IngestionQueue } from '../src/admin/ingestion-queue.service.js';
import { createUser, startApp, type TestApp, type TestUser } from './support/app.js';
import {
  importPublications,
  importStudies,
  type PublicationSpec,
  type StudySpec,
} from './support/data.js';
import { createTestDatabase, type TestDatabase } from './support/db.js';

let database: TestDatabase;
let api: TestApp;
let admin: TestUser;

beforeAll(async () => {
  database = await createTestDatabase();
  api = await startApp(database);
  admin = await createUser(database, ['researcher', 'admin']);
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

const publications = (from: number, count: number): PublicationSpec[] =>
  Array.from({ length: count }, (_, index) => ({
    pmid: String(from + index),
    doi: `10.1000/test.${from + index}`,
    title: `Fabry disease report ${from + index}`,
  }));

const counts = async () => {
  const [row] = await database.query<{
    publications: number;
    studies: number;
    identifiers: number;
    orphans: number;
    source_records: number;
  }>(
    `select (select count(*)::int from publication) as publications,
            (select count(*)::int from study) as studies,
            (select count(*)::int from publication_identifier) as identifiers,
            (select count(*)::int from publication p
               where not exists (select 1 from publication_identifier i where i.publication_id = p.id)) as orphans,
            (select count(*)::int from publication_source_record) as source_records`,
  );
  return row!;
};

const runs = async (query = ''): Promise<Page<ImportRunSummary>> =>
  (
    await api.request<Page<ImportRunSummary>>('GET', `/admin/import-runs${query}`, {
      token: admin.token,
    })
  ).body;

describe('PB-16 duplicate prevention', () => {
  const specs = publications(1000, 5);
  const studies: StudySpec[] = [{ nctId: 'NCT10000001', title: 'Fabry disease study' }];

  it('S2-TC-10 a repeated import adds no canonical record and reports the repeats', async () => {
    const first = await importPublications(database, 'fabry-disease', specs);
    expect(first).toMatchObject({ created: 5, unchanged: 0, status: 'succeeded' });
    await importStudies(database, 'fabry-disease', studies);
    const before = await counts();

    const second = await importPublications(database, 'fabry-disease', specs);
    expect(second).toMatchObject({ created: 0, updated: 0, unchanged: 5, fetched: 5, valid: 5 });
    const study = await importStudies(database, 'fabry-disease', studies);
    expect(study).toMatchObject({ created: 0, unchanged: 1 });
    expect(await counts()).toEqual(before);

    const latest = (await runs()).items.find((run) => run.id === second.runId);
    expect(latest).toMatchObject({ created: 0, updated: 0, unchanged: 5 });
  });

  it('S2-TC-11 changed source content updates the record and keeps its history', async () => {
    const before = await counts();
    const run = await importPublications(database, 'fabry-disease', [
      { ...specs[0]!, title: 'Fabry disease report 1000 (corrected)' },
    ]);
    expect(run).toMatchObject({ created: 0, updated: 1 });
    const after = await counts();
    expect(after.publications).toBe(before.publications);
    expect(after.source_records).toBe(before.source_records + 1);
  });

  it('S2-TC-12 the same work under a new source id is matched by its identifier', async () => {
    const before = await counts();
    const run = await importPublications(database, 'fabry-disease', [
      { pmid: null, doi: specs[1]!.doi, pmcid: 'PMC555', title: specs[1]!.title },
    ]);
    expect(run.created).toBe(0);
    expect((await counts()).publications).toBe(before.publications);
  });

  it('S2-TC-13 two imports of the same records at once create each record once', async () => {
    const same = publications(2000, 40);
    const before = await counts();
    const [first, second] = await Promise.all([
      importPublications(database, 'fabry-disease', same),
      importPublications(database, 'fabry-disease', same),
    ]);
    expect([first.status, second.status]).toEqual(['succeeded', 'succeeded']);
    expect(first.created + second.created).toBe(40);
    const after = await counts();
    expect(after.publications).toBe(before.publications + 40);
    expect(after.orphans).toBe(0);
  });

  it('S2-TC-14 one identifier can never belong to two records', async () => {
    await expect(
      database.query(
        `insert into publication_identifier (publication_id, identifier_type_id, value)
         select (select publication_id from publication_identifier where value = '1001'),
                (select id from lookup_identifier_type where code = 'pmid'), '1000'`,
      ),
    ).rejects.toThrow(/duplicate key/);
  });
});

describe('PB-17 ingestion monitoring', () => {
  let invalidRunId = '';

  it('S2-TC-20 an invalid record is counted, explained and never stored as valid', async () => {
    const run = await importPublications(database, 'fabry-disease', [
      { pmid: '3000', doi: 'not-a-doi', title: 'Fabry disease bad identifier' },
      { pmid: '3001', title: 'Fabry disease good record' },
    ]);
    invalidRunId = run.runId;
    expect(run).toMatchObject({ fetched: 2, valid: 1, invalid: 1, status: 'partial' });
    const [row] = await database.query<{ code: string; identifiers: number }>(
      `select s.code, (select count(*)::int from publication_identifier i where i.publication_id = p.id) as identifiers
         from publication p join lookup_record_status s on s.id = p.record_status_id
        where p.title = 'Fabry disease bad identifier'`,
    );
    expect(row).toEqual({ code: 'rejected', identifiers: 0 });
  });

  it('S2-TC-21 each run shows source, disease, times, window, counts and source date', async () => {
    const studyRun = await importStudies(database, 'gaucher-disease', [
      { nctId: 'NCT10000002', title: 'Gaucher disease study' },
    ]);
    const run = (await runs()).items.find((item) => item.id === studyRun.runId)!;
    expect(run).toMatchObject({
      source: 'ClinicalTrials.gov',
      sourceCode: 'clinicaltrials_gov',
      disease: 'Gaucher disease',
      status: 'succeeded',
      fetched: 1,
      valid: 1,
      invalid: 0,
      windowStart: '2020-01-01',
      windowEnd: '2026-12-27',
      sourceUpdatedOn: '2026-01-15',
    });
    expect(run.code).toMatch(/^IMP-[0-9A-F]{8}$/);
    expect(Date.parse(run.finishedAt!)).toBeGreaterThanOrEqual(Date.parse(run.startedAt));
  });

  it('S2-TC-22 history is paginated, newest first, without overlap', async () => {
    const first = await runs('?pageSize=3&page=1');
    const second = await runs('?pageSize=3&page=2');
    expect(first.total).toBeGreaterThanOrEqual(6);
    expect(first.items).toHaveLength(3);
    const ids = [...first.items, ...second.items].map((run) => run.id);
    expect(new Set(ids).size).toBe(ids.length);
    const times = first.items.map((run) => Date.parse(run.startedAt));
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it('S2-TC-23 errors are reviewable and paginated; an unknown run is 404, a bad id 400', async () => {
    const errors = await api.request<Page<ImportRunError>>(
      'GET',
      `/admin/import-runs/${invalidRunId}/errors?pageSize=1`,
      { token: admin.token },
    );
    expect(errors.body.total).toBeGreaterThanOrEqual(1);
    expect(errors.body.items).toHaveLength(1);
    expect(errors.body.items[0]).toMatchObject({ recordRef: 'MED:3000' });
    expect(errors.body.items[0]!.message).toMatch(/doi/i);
    const unknown = await api.request('GET', `/admin/import-runs/${randomUUID()}/errors`, {
      token: admin.token,
    });
    expect(unknown.status).toBe(404);
    const bad = await api.request('GET', '/admin/import-runs/123/errors', { token: admin.token });
    expect(bad.status).toBe(400);
    expect(
      (await api.request('GET', '/admin/import-runs?page=0', { token: admin.token })).status,
    ).toBe(400);
  });

  it('S2-TC-24 the same import cannot be queued twice; another disease can', async () => {
    const start = (diseaseSlug: string) =>
      api.request('POST', '/admin/imports', {
        token: admin.token,
        body: { source: 'europe_pmc', diseaseSlug },
      });
    expect((await start('huntingtons-disease')).status).toBe(202);
    const repeat = await start('huntingtons-disease');
    expect(repeat.status).toBe(409);
    expect(repeat.body).toMatchObject({ code: 'import_already_queued' });
    expect((await start('breast-cancer')).status).toBe(202);
    expect((await start('malaria')).status).toBe(400);
  });

  it('S2-TC-25 an unreachable queue is reported as unavailable, not left hanging', async () => {
    const queue = new IngestionQueue({ get: () => 'redis://127.0.0.1:1' } as never);
    const started = Date.now();
    await expect(
      queue.enqueue({ source: 'europe_pmc', query: 'x', requestedBy: admin.id }),
    ).rejects.toMatchObject({ status: 503 });
    expect(Date.now() - started).toBeLessThan(15_000);
    void queue.onModuleDestroy().catch(() => undefined);
  });

  it('S2-TC-26 a run left running by a stopped process is closed as failed', async () => {
    const [stale] = await database.query<{ id: string }>(
      `insert into import_run (data_source_id, status, started_at, query_text)
       select id, 'running', now() - interval '3 hours', 'stale' from data_source where code = 'europe_pmc'
       returning id`,
    );
    const [fresh] = await database.query<{ id: string }>(
      `insert into import_run (data_source_id, status, query_text)
       select id, 'running', 'fresh' from data_source where code = 'europe_pmc' returning id`,
    );
    expect(await new PgImportStore(database.pool).failStaleRuns()).toBe(1);
    const rows = await database.query<{ id: string; status: string }>(
      'select id, status from import_run where id = any($1)',
      [[stale!.id, fresh!.id]],
    );
    expect(Object.fromEntries(rows.map((r) => [r.id, r.status]))).toEqual({
      [stale!.id]: 'failed',
      [fresh!.id]: 'running',
    });
  });

  it('S2-TC-27 the pilot limit of 5,000 records is never exceeded', async () => {
    const { publications: p, studies: s } = await counts();
    await database.query(
      `insert into publication (title, record_status_id, text_level_id)
       select 'filler ' || n,
              (select id from lookup_record_status where code = 'rejected'),
              (select id from lookup_text_level where code = 'title_only')
         from generate_series(1, $1) as n`,
      [4999 - p - s],
    );
    const run = await importPublications(database, 'fabry-disease', publications(9000, 3));
    expect(run).toMatchObject({ fetched: 3, valid: 1, invalid: 2, created: 1 });
    const after = await counts();
    expect(after.publications + after.studies).toBe(5000);
    const [error] = await database.query<{ n: number }>(
      `select count(*)::int as n from import_run_error
        where import_run_id = $1 and error_code = 'PILOT_RECORD_LIMIT'`,
      [run.runId],
    );
    expect(error!.n).toBe(2);
    // Records already held can still be refreshed at the limit.
    const repeat = await importPublications(database, 'fabry-disease', publications(9000, 1));
    expect(repeat).toMatchObject({ unchanged: 1, invalid: 0 });
  });
});
