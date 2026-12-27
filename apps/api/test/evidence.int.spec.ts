/**
 * Sprint 3: PB-19 identifiers and source links, PB-25 filtering, PB-26 coverage, PB-27/28
 * publications and PB-30/31 studies. One or more cases per decision-table rule (T1..T5).
 */
import type {
  DiseaseCoverage,
  EvidencePage,
  PublicationDetail,
  PublicationSummary,
  SourceIdentity,
  StudyDetail,
  StudySummary,
} from '@resqyn/shared';
import { createUser, startApp, type TestApp, type TestUser } from './support/app.js';
import { importPublications, importStudies, publish } from './support/data.js';
import { createTestDatabase, type TestDatabase } from './support/db.js';

const HD = 'huntingtons-disease';
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

let database: TestDatabase;
let api: TestApp;
let researcher: TestUser;

const get = <T = Record<string, unknown>>(path: string) =>
  api.request<T>('GET', path, { token: researcher.token });
const publications = async (query = '') =>
  (await get<EvidencePage<PublicationSummary>>(`/publications${query}`)).body;
const studies = async (query = '') =>
  (await get<EvidencePage<StudySummary>>(`/studies${query}`)).body;

async function publicationId(title: string): Promise<string> {
  const [row] = await database.query<{ id: string }>(
    'select id from publication where title = $1',
    [title],
  );
  return row!.id;
}
async function studyId(nctId: string): Promise<string> {
  const [row] = await database.query<{ study_id: string }>(
    'select study_id from study_identifier where value = $1',
    [nctId],
  );
  return row!.study_id;
}

beforeAll(async () => {
  database = await createTestDatabase();
  api = await startApp(database);
  researcher = await createUser(database, ['researcher']);

  await importPublications(database, HD, [
    {
      pmid: '100',
      doi: '10.1000/full',
      pmcid: 'PMC100',
      title: "Huntington's disease full record",
      date: '2024-03-05',
    },
    {
      pmid: '101',
      title: "Huntington's disease without abstract",
      abstract: null,
      journal: null,
      date: '2021',
    },
    { pmid: '102', title: "Huntington's disease without source link", date: '2019-07' },
  ]);
  // 24 records that share one date: pagination must still be stable.
  await importPublications(
    database,
    HD,
    Array.from({ length: 24 }, (_, i) => ({
      pmid: String(200 + i),
      title: `Huntington's disease series part ${String(i).padStart(2, '0')}`,
      date: '2022-01-01',
    })),
  );
  await importPublications(database, 'fabry-disease', [
    { pmid: '300', title: 'Fabry disease record' },
  ]);
  await importStudies(database, HD, [
    {
      nctId: 'NCT30000001',
      title: "Huntington's disease trial",
      phases: ['PHASE2'],
      status: 'RECRUITING',
      start: '2024-02-10',
    },
    {
      nctId: 'NCT30000002',
      title: "Huntington's disease observation",
      type: 'OBSERVATIONAL',
      phases: null,
      status: 'UNKNOWN',
      start: null,
      completion: null,
    },
    {
      nctId: 'NCT30000003',
      title: "Huntington's disease older trial",
      phases: null,
      status: 'COMPLETED',
      start: '2018-06',
    },
  ]);
  // One record the source gave no page for.
  await database.query('update publication set source_url = null where title = $1', [
    "Huntington's disease without source link",
  ]);
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('before anything is published', () => {
  it('S3-TC-01 (T3 R3) coverage says the dataset is unavailable', async () => {
    const { status, body } = await get<DiseaseCoverage>(`/diseases/${HD}/coverage`);
    expect(status).toBe(200);
    expect(body).toMatchObject({ outcome: 'dataset_unavailable', datasetVersion: null });
  });

  it('S3-TC-02 (T1 R2) no record is offered', async () => {
    const id = await publicationId("Huntington's disease full record");
    expect(await publications()).toMatchObject({ total: 0, items: [], datasetVersion: null });
    expect((await get(`/publications/${id}`)).status).toBe(404);
    expect((await get(`/evidence/publication/${id}/source`)).status).toBe(404);
  });
});

describe('published dataset', () => {
  beforeAll(() => publish(database));

  describe('PB-19 identifiers and source links (T1)', () => {
    it.each([
      ['/publications/not-an-id', 400],
      ['/studies/123', 400],
      ['/evidence/trial/00000000-0000-4000-8000-000000000000/source', 400],
      ['/evidence/publication/abc/source', 400],
    ])('S3-TC-10 (R1) %s is refused', async (path, status) => {
      expect((await get(path)).status).toBe(status);
    });

    it('S3-TC-11 (R2) an unknown or unpublished record is unavailable', async () => {
      expect((await get(`/evidence/study/${UNKNOWN_ID}/source`)).status).toBe(404);
      expect((await get(`/publications/${UNKNOWN_ID}`)).status).toBe(404);
    });

    it('S3-TC-12 (R3) a record without a source link keeps its identifiers and says so', async () => {
      const id = await publicationId("Huntington's disease without source link");
      const { body } = await get<SourceIdentity>(`/evidence/publication/${id}/source`);
      expect(body.sourceUrl).toBeNull();
      expect(body.identifiers).toContainEqual(
        expect.objectContaining({ type: 'pmid', value: '102' }),
      );
      expect(body.missingIdentifiers.map((item) => item.type)).toEqual(['pmcid', 'doi']);
    });

    it('S3-TC-13 (R4) identifiers are shown as the source gave them, with the original link', async () => {
      const id = await publicationId("Huntington's disease full record");
      const { body } = await get<SourceIdentity>(`/evidence/publication/${id}/source`);
      expect(body).toMatchObject({
        type: 'publication',
        source: { code: 'europe_pmc', name: 'Europe PMC' },
        sourceRecordId: 'MED:100',
        datasetVersion: { label: 'v1' },
        missingIdentifiers: [],
      });
      expect(body.sourceUrl).toMatch(/^https:\/\/europepmc\.org\//);
      expect(body.identifiers.map((item) => [item.type, item.value])).toEqual([
        ['pmid', '100'],
        ['pmcid', 'PMC100'],
        ['doi', '10.1000/full'],
        ['europe_pmc_id', 'MED:100'],
      ]);
      expect(body.identifiers.find((item) => item.type === 'doi')?.url).toBe(
        'https://doi.org/10.1000/full',
      );
    });

    it('S3-TC-14 (R4) a study is identified by its NCT ID', async () => {
      const id = await studyId('NCT30000001');
      const { body } = await get<SourceIdentity>(`/evidence/study/${id}/source`);
      expect(body.identifiers).toEqual([
        {
          type: 'nct',
          label: 'NCT ID',
          value: 'NCT30000001',
          url: 'https://clinicaltrials.gov/study/NCT30000001',
        },
      ]);
      expect(body.sourceUpdatedOn).toBe('2026-01-15');
    });
  });

  describe('PB-25 filtering (T2)', () => {
    it.each([
      'page=0',
      'page=abc',
      'pageSize=101',
      'yearFrom=2025&yearTo=2020',
      'yearFrom=12',
      'textLevel=everything',
      'source=pubmed',
      'phase=PHASE9',
      'sort=title',
      'disease=Huntington%27s',
    ])('S3-TC-20 (R1) publications refuse %s', async (query) => {
      expect((await get(`/publications?${query}`)).status).toBe(400);
    });

    it.each(['phase=PHASE9', 'status=DONE', 'type=TRIAL', 'textLevel=abstract'])(
      'S3-TC-21 (R1) studies refuse %s',
      async (query) => {
        expect((await get(`/studies?${query}`)).status).toBe(400);
      },
    );

    it('S3-TC-22 (R1) a topic outside the pilot is not an empty result', async () => {
      const response = await get('/publications?disease=malaria');
      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({ code: 'not_in_pilot' });
    });

    it('S3-TC-23 (R3) no match gives an empty page with a count of zero', async () => {
      expect(await publications('?q=zzzz')).toMatchObject({ total: 0, items: [] });
      expect(await studies(`?disease=${HD}&status=TERMINATED`)).toMatchObject({
        total: 0,
        items: [],
      });
    });

    it('S3-TC-24 (R4) each publication filter agrees with the stored records', async () => {
      const count = async (where: string): Promise<number> => {
        const [row] = await database.query<{ n: number }>(
          `select count(*)::int as n from publication p
             join disease_publication_link l on l.publication_id = p.id
             join disease d on d.id = l.disease_id
            where d.slug = '${HD}' and ${where}`,
        );
        return row!.n;
      };
      const total = async (query: string) => (await publications(`?disease=${HD}&${query}`)).total;
      expect(await total('')).toBe(await count('true'));
      expect(await total('yearFrom=2022&yearTo=2022')).toBe(
        await count('extract(year from p.published_on) = 2022'),
      );
      expect(await total('yearFrom=2023')).toBe(await count("p.published_on >= '2023-01-01'"));
      expect(await total('yearTo=2021')).toBe(await count("p.published_on < '2022-01-01'"));
      expect(await total('textLevel=title_only')).toBe(1);
      expect(await total('source=europe_pmc')).toBe(await count('true'));
      expect(await total('q=10.1000%2Ffull')).toBe(1);
      expect(await total('q=%25')).toBe(0);
    });

    it('S3-TC-25 (R4) study filters combine and agree with the stored records', async () => {
      const nct = async (query: string) =>
        (await studies(`?disease=${HD}&${query}`)).items.map((item) => item.nctId);
      expect(await nct('phase=PHASE2')).toEqual(['NCT30000001']);
      expect(await nct('phase=NA')).toEqual(['NCT30000002']);
      expect(await nct('phase=UNKNOWN')).toEqual(['NCT30000003']);
      expect(await nct('status=COMPLETED&phase=UNKNOWN')).toEqual(['NCT30000003']);
      expect(await nct('type=OBSERVATIONAL')).toEqual(['NCT30000002']);
      expect(await nct('yearFrom=2019')).toEqual(['NCT30000001']);
      expect(await nct('yearTo=2018')).toEqual(['NCT30000003']);
      expect(await nct('q=nct30000002')).toEqual(['NCT30000002']);
    });

    it('S3-TC-26 (R4) paging is stable: every record exactly once, one total, one version', async () => {
      const seen: string[] = [];
      for (let page = 1; page <= 3; page += 1) {
        const result = await publications(`?disease=${HD}&version=v1&pageSize=10&page=${page}`);
        expect(result.total).toBe(27);
        expect(result.datasetVersion?.label).toBe('v1');
        seen.push(...result.items.map((item) => item.id));
      }
      expect(seen).toHaveLength(27);
      expect(new Set(seen).size).toBe(27);
      expect((await publications(`?disease=${HD}&page=99`)).items).toEqual([]);
    });

    it('S3-TC-27 (R4) a disease filter never returns another disease’s records', async () => {
      const result = await publications('?disease=fabry-disease');
      expect(result.items.map((item) => item.title)).toEqual(['Fabry disease record']);
    });
  });

  describe('PB-26 coverage and missing labels (T3)', () => {
    it('S3-TC-30 (R2) a topic outside the pilot', async () => {
      const { status, body } = await get<DiseaseCoverage>('/diseases/malaria/coverage');
      expect(status).toBe(200);
      expect(body).toMatchObject({ outcome: 'not_in_pilot', disease: null, sources: [] });
    });

    it('S3-TC-31 (R4) a pilot disease with no approved evidence is labelled, not "not found"', async () => {
      const { body } = await get<DiseaseCoverage>('/diseases/gaucher-disease/coverage');
      expect(body).toMatchObject({
        outcome: 'no_evidence',
        datasetVersion: { label: 'v1' },
        totals: { publications: 0, studies: 0 },
      });
    });

    it('S3-TC-32 (R5) counts by source, retrieval dates and missing fields', async () => {
      const { body } = await get<DiseaseCoverage>(`/diseases/${HD}/coverage`);
      expect(body.outcome).toBe('available');
      expect(body.totals).toEqual({ publications: 27, studies: 3 });
      expect(body.sources).toEqual([
        expect.objectContaining({ code: 'clinicaltrials_gov', publications: 0, studies: 3 }),
        expect.objectContaining({
          code: 'europe_pmc',
          publications: 27,
          studies: 0,
          retrievedTo: expect.any(String),
        }),
      ]);
      const missing = Object.fromEntries(
        body.missing.map((gap) => [`${gap.recordType}:${gap.key}`, [gap.kind, gap.count]]),
      );
      expect(missing).toMatchObject({
        'publication:abstract': ['unavailable', 1],
        'publication:journal': ['not_reported', 1],
        'publication:doi': ['not_reported', 26],
        'study:phase_na': ['not_applicable', 1],
        'study:phase': ['not_reported', 1],
        'study:status': ['not_reported', 1],
        'study:start_on': ['not_reported', 1],
        'study:completion_on': ['not_reported', 1],
      });
      expect(missing).not.toHaveProperty('publication:pmid');
    });

    it('S3-TC-33 an older dataset version is refused, never mixed', async () => {
      for (const path of [
        `/diseases/${HD}/coverage?version=v0`,
        `/diseases/${HD}?version=v0`,
        '/publications?version=v0',
        '/studies?version=v0',
      ]) {
        const response = await get(path);
        expect({ path, status: response.status }).toEqual({ path, status: 409 });
        expect(response.body).toMatchObject({ code: 'dataset_version_superseded' });
      }
    });
  });

  describe('PB-27 and PB-28 publications (T4)', () => {
    it('S3-TC-40 (R2) an empty list is an ordinary answer', async () => {
      expect(await publications('?disease=appendiceal-cancer')).toMatchObject({
        total: 0,
        items: [],
        datasetVersion: { label: 'v1' },
      });
    });

    it('S3-TC-41 (R3) each row shows title, year, identifier and source', async () => {
      const result = await publications(`?disease=${HD}&q=full+record`);
      expect(result.items).toEqual([
        expect.objectContaining({
          title: "Huntington's disease full record",
          year: 2024,
          identifier: expect.objectContaining({ type: 'pmid', value: '100' }),
          source: 'Europe PMC',
          textLevel: 'abstract',
        }),
      ]);
    });

    it('S3-TC-42 (R4) a record asked for in another disease’s context is unavailable', async () => {
      const id = await publicationId('Fabry disease record');
      expect((await get(`/publications/${id}?disease=fabry-disease`)).status).toBe(200);
      expect((await get(`/publications/${id}?disease=${HD}`)).status).toBe(404);
    });

    it('S3-TC-43 (R5) no permitted abstract: metadata stays, the abstract is absent', async () => {
      const id = await publicationId("Huntington's disease without abstract");
      const { body } = await get<PublicationDetail>(`/publications/${id}`);
      expect(body).toMatchObject({
        abstract: null,
        journal: null,
        textLevel: 'title_only',
        publishedOn: '2021-01-01',
        datePrecision: 'year',
      });
    });

    it('S3-TC-44 (R6) metadata, abstract, identifiers, dates and version', async () => {
      const id = await publicationId("Huntington's disease full record");
      const { body } = await get<PublicationDetail>(`/publications/${id}?disease=${HD}&version=v1`);
      expect(body).toMatchObject({
        abstract: 'A short abstract.',
        journal: 'Journal of Tests',
        authors: ['Khan A', 'Ali B'],
        publishedOn: '2024-03-05',
        datePrecision: 'day',
        sourceRecordId: 'MED:100',
        datasetVersion: { label: 'v1' },
        missingIdentifiers: [],
        diseases: [{ slug: HD }],
        saved: false,
      });
      expect(body.retrievedAt).toEqual(expect.any(String));
    });
  });

  describe('PB-30 and PB-31 studies (T5)', () => {
    it('S3-TC-50 (R2) an empty list is an ordinary answer', async () => {
      expect(await studies('?disease=fabry-disease')).toMatchObject({ total: 0, items: [] });
    });

    it('S3-TC-51 (R3) each row shows NCT ID, title and source', async () => {
      const result = await studies(`?disease=${HD}`);
      expect(result.items).toHaveLength(3);
      for (const item of result.items) {
        expect(item).toMatchObject({
          nctId: expect.stringMatching(/^NCT\d{8}$/),
          title: expect.any(String),
          source: 'ClinicalTrials.gov',
          sourceUrl: `https://clinicaltrials.gov/study/${item.nctId}`,
        });
      }
    });

    it('S3-TC-52 (R4) an unknown study is unavailable', async () => {
      expect((await get(`/studies/${UNKNOWN_ID}`)).status).toBe(404);
    });

    it('S3-TC-53 (R5, R6) not applicable and not reported stay different', async () => {
      const observation = await get<StudyDetail>(`/studies/${await studyId('NCT30000002')}`);
      expect(observation.body).toMatchObject({
        phase: { code: 'NA', label: 'Not applicable' },
        status: { code: 'UNKNOWN', label: 'Unknown' },
        startOn: null,
        startPrecision: null,
        completionOn: null,
      });
      const older = await get<StudyDetail>(`/studies/${await studyId('NCT30000003')}`);
      expect(older.body.phase).toEqual({ code: 'UNKNOWN', label: 'Not reported' });
    });

    it('S3-TC-54 (R7) dates keep the precision the source reported', async () => {
      const { body } = await get<StudyDetail>(`/studies/${await studyId('NCT30000003')}`);
      expect(body).toMatchObject({
        startOn: '2018-06-01',
        startPrecision: 'month',
        completionPrecision: 'day',
        lastUpdatedOn: '2026-01-15',
      });
    });
  });

  describe('request errors', () => {
    it('S3-TC-60 (T2 R2, T3 R1, T4 R1, T5 R1) a failed query is an error, never an empty list', async () => {
      await database.query('alter table published_publication rename to published_publication_off');
      await database.query('alter table published_study rename to published_study_off');
      try {
        for (const path of ['/publications', '/studies', `/diseases/${HD}/coverage`]) {
          const response = await get(path);
          expect({ path, status: response.status }).toEqual({ path, status: 500 });
          expect(response.body).not.toHaveProperty('items');
          expect(JSON.stringify(response.body)).not.toMatch(/published_|relation/);
        }
      } finally {
        await database.query(
          'alter table published_publication_off rename to published_publication',
        );
        await database.query('alter table published_study_off rename to published_study');
      }
      expect((await publications()).total).toBeGreaterThan(0);
    });
  });
});
