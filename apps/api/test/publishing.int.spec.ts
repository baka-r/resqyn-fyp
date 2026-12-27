/** PB-20 link review and PB-21 validated dataset publishing. */
import { randomUUID } from 'node:crypto';
import type {
  DashboardSummary,
  DatasetPreview,
  DatasetVersionSummary,
  EvidencePage,
  LinkReviewItem,
  LinkReviewPage,
  Page,
  PublicationSummary,
  StudySummary,
} from '@resqyn/shared';
import { createUser, startApp, type TestApp, type TestUser } from './support/app.js';
import { importPublications, importStudies } from './support/data.js';
import { createTestDatabase, type TestDatabase } from './support/db.js';

let database: TestDatabase;
let api: TestApp;
let admin: TestUser;
let researcher: TestUser;

const APPROVED_TITLE = 'Fabry disease enzyme therapy';
const PENDING_TITLE = 'Lysosomal storage outcomes';

beforeAll(async () => {
  database = await createTestDatabase();
  api = await startApp(database);
  admin = await createUser(database, ['researcher', 'admin']);
  researcher = await createUser(database, ['researcher']);
  await importPublications(database, 'fabry-disease', [
    { pmid: '1', doi: '10.1000/a', title: APPROVED_TITLE },
    { pmid: '2', title: PENDING_TITLE },
    { pmid: '3', title: 'Kidney screening cohort' },
  ]);
  await importStudies(database, 'fabry-disease', [
    { nctId: 'NCT00000001', title: 'Fabry disease registry' },
    { nctId: 'NCT00000002', title: 'Enzyme study without the name' },
  ]);
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

const get = async <T>(path: string, user: TestUser = researcher): Promise<T> =>
  (await api.request<T>('GET', path, { token: user.token })).body;
const titles = async (): Promise<string[]> =>
  (await get<EvidencePage<PublicationSummary>>('/publications?pageSize=100')).items
    .map((item) => item.title)
    .sort();
const publishApi = () =>
  api.request<DatasetVersionSummary>('POST', '/admin/datasets/publish', {
    token: admin.token,
    body: { note: 'integration' },
  });
const links = (status = 'pending') => get<LinkReviewPage>(`/admin/links?status=${status}`, admin);
const linkOf = async (title: string, status = 'pending'): Promise<LinkReviewItem> =>
  (await links(status)).items.find((item) => item.recordTitle === title)!;
const review = (link: LinkReviewItem, decision: string, expected?: string) =>
  api.request('PATCH', `/admin/links/${link.kind}/${link.id}`, {
    token: admin.token,
    body: { decision, ...(expected ? { expected } : {}) },
  });
const auditCount = async (action: string, entityId?: string): Promise<number> => {
  const [row] = await database.query<{ n: number }>(
    `select count(*)::int as n from audit_log where action = $1 and ($2::uuid is null or entity_id = $2)`,
    [action, entityId ?? null],
  );
  return row!.n;
};

describe('PB-21 publishing', () => {
  it('S2-TC-40 imported records are not research evidence before publication', async () => {
    const list = await get<EvidencePage<PublicationSummary>>('/publications');
    expect(list).toMatchObject({ total: 0, items: [], datasetVersion: null });
    expect((await get<EvidencePage<StudySummary>>('/studies')).total).toBe(0);
    expect(await get<DashboardSummary>('/dashboard/summary')).toMatchObject({
      publications: 0,
      studies: 0,
      datasetVersion: null,
    });
    const profile = await get<{ publicationCount: number; recentPublications: unknown[] }>(
      '/diseases/fabry-disease',
    );
    expect(profile).toMatchObject({ publicationCount: 0, recentPublications: [] });
  });

  it('S2-TC-41 the preview lists what would be published and what is withheld', async () => {
    const preview = await get<DatasetPreview>('/admin/datasets/preview', admin);
    expect(preview).toMatchObject({
      current: null,
      publications: { eligible: 1, added: 1, changed: 0, removed: 0 },
      studies: { eligible: 1, added: 1 },
      pendingLinks: 3,
      canPublish: true,
    });
  });

  it('S2-TC-42 publishing creates version v1 with only approved, validated records', async () => {
    const response = await publishApi();
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      label: 'v1',
      publications: 1,
      studies: 1,
      links: 2,
      isCurrent: true,
      publishedBy: 'Test Admin',
      note: 'integration',
    });
    expect(await titles()).toEqual([APPROVED_TITLE]);
    expect((await get<EvidencePage<StudySummary>>('/studies')).items.map((s) => s.nctId)).toEqual([
      'NCT00000001',
    ]);
    expect(await auditCount('dataset.publish')).toBe(1);
  });

  it('S2-TC-43 publishing without a change is refused', async () => {
    const response = await publishApi();
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ code: 'nothing_to_publish' });
  });
});

describe('PB-20 link review', () => {
  it('S2-TC-30 a questionable link is listed with its basis and source link, and withheld', async () => {
    const link = await linkOf(PENDING_TITLE);
    expect(link).toMatchObject({
      status: 'needs_review',
      disease: { slug: 'fabry-disease' },
      recordSubtitle: 'PMID 2',
      sourceUrl: expect.stringMatching(/^https:\/\//),
      reviewedBy: null,
    });
    expect(link.mappingBasis).toMatch(/needs review/i);
    expect(await titles()).not.toContain(PENDING_TITLE);
  });

  it('S2-TC-31 an approved link is published by the next version, not before', async () => {
    const link = await linkOf(PENDING_TITLE);
    expect((await review(link, 'approved')).status).toBe(204);
    expect(await titles()).toEqual([APPROVED_TITLE]);
    expect(
      (await get<DatasetPreview>('/admin/datasets/preview', admin)).publications,
    ).toMatchObject({
      added: 1,
    });
    expect((await publishApi()).body.label).toBe('v2');
    expect(await titles()).toEqual([APPROVED_TITLE, PENDING_TITLE].sort());

    const decided = await linkOf(PENDING_TITLE, 'reviewed');
    expect(decided).toMatchObject({ status: 'approved', reviewedBy: 'Test Admin' });
    expect(Date.parse(decided.reviewedAt!)).not.toBeNaN();
  });

  it('S2-TC-32 repeating a decision changes nothing and adds no audit entry', async () => {
    const link = await linkOf(PENDING_TITLE, 'reviewed');
    expect(await auditCount('link.review', link.id)).toBe(1);
    expect((await review(link, 'approved')).status).toBe(204);
    expect(await auditCount('link.review', link.id)).toBe(1);
  });

  it('S2-TC-33 a stale decision is refused; reversing needs the current state', async () => {
    const link = await linkOf(PENDING_TITLE, 'reviewed');
    const stale = await review(link, 'rejected');
    expect(stale.status).toBe(409);
    expect(stale.body).toMatchObject({ code: 'link_state_changed' });

    expect((await review(link, 'rejected', 'approved')).status).toBe(204);
    // The published version does not change under the reader.
    expect(await titles()).toContain(PENDING_TITLE);
    const [audit] = await database.query<{ detail: { from: string; decision: string } }>(
      `select detail from audit_log where entity_id = $1 order by created_at desc limit 1`,
      [link.id],
    );
    expect(audit!.detail).toEqual({ from: 'approved', decision: 'rejected' });

    expect((await publishApi()).body).toMatchObject({ label: 'v3', publications: 1 });
    expect(await titles()).toEqual([APPROVED_TITLE]);
    const [status] = await database.query<{ code: string }>(
      `select s.code from publication p join lookup_record_status s on s.id = p.record_status_id
        where p.title = $1`,
      [PENDING_TITLE],
    );
    expect(status!.code).toBe('validated');
  });

  it('S2-TC-34 two administrators deciding at once: one decision wins, one is refused', async () => {
    const link = await linkOf('Kidney screening cohort');
    const results = await Promise.all([review(link, 'approved'), review(link, 'rejected')]);
    expect(results.map((r) => r.status).sort()).toEqual([204, 409]);
    expect(await auditCount('link.review', link.id)).toBe(1);
  });

  it('S2-TC-35 invalid decisions and unknown links are refused', async () => {
    const link = await linkOf('Enzyme study without the name');
    expect((await review(link, 'maybe')).status).toBe(400);
    expect((await review({ ...link, id: 'abc' }, 'approved')).status).toBe(400);
    expect((await review({ ...link, id: randomUUID() }, 'approved')).status).toBe(404);
    expect((await review({ ...link, kind: 'disease' as 'study' }, 'approved')).status).toBe(404);
  });
});

describe('PB-21 versioned, atomic and isolated', () => {
  const current = async (): Promise<string> =>
    (await get<Page<DatasetVersionSummary>>('/admin/datasets', admin)).items.find(
      (item) => item.isCurrent,
    )!.label;

  it('S2-TC-44 a changed record keeps its published text until the next version', async () => {
    // S2-TC-34 may have approved one more link: publish it so the counts below are exact.
    await publishApi();
    await importPublications(database, 'fabry-disease', [
      { pmid: '1', doi: '10.1000/a', title: `${APPROVED_TITLE} (revised)` },
    ]);
    expect(await titles()).toContain(APPROVED_TITLE);
    expect((await get<DatasetPreview>('/admin/datasets/preview', admin)).publications.changed).toBe(
      1,
    );
    await publishApi();
    expect(await titles()).toContain(`${APPROVED_TITLE} (revised)`);
  });

  it('S2-TC-45 a failure while publishing leaves the current version untouched', async () => {
    await importStudies(database, 'fabry-disease', [
      { nctId: 'NCT00000003', title: 'Fabry disease second registry' },
    ]);
    const before = await current();
    const [versions] = await database.query<{ n: number }>(
      'select count(*)::int as n from dataset_version',
    );
    await database.query(`
      create function resqyn.fail_publication() returns trigger language plpgsql as
        $$ begin raise exception 'injected failure'; end $$;
      create trigger trg_fail before insert on resqyn.published_study
        for each row execute function resqyn.fail_publication()`);
    expect((await publishApi()).status).toBe(500);
    expect(await current()).toBe(before);
    const [after] = await database.query<{ n: number }>(
      'select count(*)::int as n from dataset_version',
    );
    expect(after!.n).toBe(versions!.n);
    await database.query(`
      drop trigger trg_fail on resqyn.published_study;
      drop function resqyn.fail_publication()`);
    expect((await publishApi()).status).toBe(201);
    expect(await current()).not.toBe(before);
  });

  it('S2-TC-46 two publish requests at once create exactly one version', async () => {
    await importStudies(database, 'fabry-disease', [
      { nctId: 'NCT00000004', title: 'Fabry disease third registry' },
    ]);
    const results = await Promise.all([publishApi(), publishApi()]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it('S2-TC-47 published rows cannot be edited', async () => {
    await expect(
      database.query(`update published_publication set title = 'changed'`),
    ).rejects.toThrow(/immutable/);
    await expect(database.query(`update published_study set status = 'UNKNOWN'`)).rejects.toThrow(
      /immutable/,
    );
  });

  it('S2-TC-48 a request for a superseded version is refused instead of mixing versions', async () => {
    const label = await current();
    expect(
      (await api.request('GET', `/publications?version=${label}`, { token: researcher.token }))
        .status,
    ).toBe(200);
    const old = await api.request('GET', '/publications?version=v1', { token: researcher.token });
    expect(old.status).toBe(409);
    expect(old.body).toMatchObject({ code: 'dataset_version_superseded' });
  });

  it('S2-TC-49 only published records can be saved', async () => {
    const [published] = (await get<EvidencePage<PublicationSummary>>('/publications')).items;
    const save = (id: string) =>
      api.request('PUT', `/workspace/records/publication/${id}`, { token: researcher.token });
    expect((await save(published!.id)).status).toBe(204);
    const [withheld] = await database.query<{ id: string }>(
      'select id from publication where title = $1',
      [PENDING_TITLE],
    );
    expect((await save(withheld!.id)).status).toBe(404);
    expect((await save('not-an-id')).status).toBe(404);
  });
});
