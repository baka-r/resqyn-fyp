/** PB-23 disease and synonym search, PB-24 disease profile with linked evidence. */
import type { DiseaseProfile, DiseaseSummary } from '@resqyn/shared';
import { createUser, startApp, type TestApp, type TestUser } from './support/app.js';
import { importPublications, importStudies, publish } from './support/data.js';
import { createTestDatabase, type TestDatabase } from './support/db.js';

let database: TestDatabase;
let api: TestApp;
let researcher: TestUser;

beforeAll(async () => {
  database = await createTestDatabase();
  api = await startApp(database);
  researcher = await createUser(database, ['researcher']);
  await importPublications(database, 'huntingtons-disease', [
    {
      pmid: '10',
      doi: '10.1000/h1',
      title: "Huntington's disease progression",
      date: '2023-05-01',
    },
    { pmid: '11', title: 'Motor symptoms in a cohort' },
  ]);
  await importStudies(database, 'huntingtons-disease', [
    { nctId: 'NCT20000001', title: "Huntington's disease natural history" },
  ]);
  await publish(database);
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

const search = async (q: string): Promise<DiseaseSummary[]> =>
  (
    await api.request<DiseaseSummary[]>('GET', `/diseases?q=${encodeURIComponent(q)}`, {
      token: researcher.token,
    })
  ).body;
const slugs = async (q: string): Promise<string[]> => (await search(q)).map((d) => d.slug);

describe('PB-23 search', () => {
  it('S2-TC-50 every disease name and reviewed synonym finds its disease', async () => {
    const terms = await database.query<{ slug: string; term: string }>(
      `select slug, name as term from disease
       union all
       select d.slug, s.synonym from disease_synonym s join disease d on d.id = s.disease_id
        where s.reviewed`,
    );
    expect(terms.length).toBeGreaterThan(12);
    for (const { slug, term } of terms) {
      expect({ term, found: (await slugs(term)).includes(slug) }).toEqual({ term, found: true });
    }
  });

  it.each([
    ['huntingtons', 'huntingtons-disease'],
    ["HUNTINGTON'S DISEASE", 'huntingtons-disease'],
    ['Huntington’s', 'huntingtons-disease'],
    ['  huntington  ', 'huntingtons-disease'],
    ['hunting', 'huntingtons-disease'],
    ['anderson fabry', 'fabry-disease'],
    ['Anderson-Fabry', 'fabry-disease'],
    ['breast cancer', 'breast-cancer'],
    ['cancer breast', 'breast-cancer'],
    ['gauch', 'gaucher-disease'],
    ['alzheimer', 'alzheimers-disease'],
    ['appendiceal', 'appendiceal-cancer'],
  ])('S2-TC-51 "%s" retrieves %s', async (query, slug) => {
    expect(await slugs(query)).toContain(slug);
  });

  it.each([
    'malaria',
    'diabetes',
    'ease',
    'abry',
    'fabry cancer',
    '%',
    "'; drop table disease; --",
  ])('S2-TC-52 "%s" has no match', async (query) => {
    expect(await slugs(query)).toEqual([]);
  });

  it('S2-TC-53 the response names the matched term; without a query all six are listed', async () => {
    const [match] = await search('huntingtons');
    expect(match!.matchedTerm).toMatch(/Huntington/);
    const all = await search('');
    expect(all).toHaveLength(6);
    expect(all.every((d) => d.matchedTerm === null)).toBe(true);
  });

  it('S2-TC-54 counts come from the published version', async () => {
    const [match] = await search('huntington');
    expect(match).toMatchObject({ publicationCount: 1, studyCount: 1 });
  });
});

describe('PB-24 disease profile', () => {
  const profile = async (slug: string) =>
    api.request<DiseaseProfile>('GET', `/diseases/${slug}`, { token: researcher.token });

  it('S2-TC-60 links publications and studies with their original source links', async () => {
    const { body } = await profile('huntingtons-disease');
    expect(body).toMatchObject({
      name: expect.stringContaining('Huntington'),
      publicationCount: 1,
      studyCount: 1,
      datasetVersion: 'v1',
      sources: ['ClinicalTrials.gov', 'Europe PMC'],
    });
    expect(body.recentPublications).toEqual([
      expect.objectContaining({
        title: "Huntington's disease progression",
        identifier: expect.objectContaining({ type: 'pmid', value: '10' }),
        source: 'Europe PMC',
        sourceUrl: expect.stringMatching(/^https:\/\/europepmc\.org\//),
      }),
    ]);
    expect(body.recentStudies).toEqual([
      expect.objectContaining({
        nctId: 'NCT20000001',
        source: 'ClinicalTrials.gov',
        sourceUrl: 'https://clinicaltrials.gov/study/NCT20000001',
      }),
    ]);
    expect(body.identifiers.length).toBeGreaterThanOrEqual(2);
  });

  it('S2-TC-61 a disease with no published evidence shows zero counts, not another disease’s records', async () => {
    const { body } = await profile('gaucher-disease');
    expect(body).toMatchObject({
      publicationCount: 0,
      studyCount: 0,
      recentPublications: [],
      recentStudies: [],
      sources: [],
    });
  });

  it('S2-TC-62 a disease outside the pilot is reported as such', async () => {
    const response = await api.request('GET', '/diseases/malaria', { token: researcher.token });
    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ code: 'not_in_pilot' });
  });

  it('S2-TC-63 profiles need a signed-in user', async () => {
    expect((await api.request('GET', '/diseases/fabry-disease')).status).toBe(401);
  });
});
