/** The Sprint 2 migrations on a database that already holds Sprint 1 data. */
import { createTestDatabase, type TestDatabase } from './support/db.js';

let database: TestDatabase;

afterEach(async () => {
  await database?.drop();
});

/** Rows as Sprint 1 wrote them: valid records were "published" at once, in dataset version v1. */
async function sprint1Data(): Promise<void> {
  await database.query(`
    insert into dataset_version (version_label, note, published_at)
      values ('v1', 'Sprint 1 pilot import', '2026-12-16T12:00:00Z');
    insert into import_run (data_source_id, status, query_text)
      select id, 'succeeded', 'sprint 1' from data_source where code = 'europe_pmc';
    with rec as (
      insert into publication (title, record_status_id, text_level_id, dataset_version_id)
      select t.title, s.id, l.id, (select id from dataset_version where version_label = 'v1')
        from (values ('approved one', 'published'), ('needs review one', 'published'),
                     ('rejected one', 'rejected')) as t(title, status)
        join lookup_record_status s on s.code = t.status
        join lookup_text_level l on l.code = 'title_only'
      returning id, title
    ), ids as (
      insert into publication_identifier (publication_id, identifier_type_id, value)
      select id, (select id from lookup_identifier_type where code = 'pmid'), title from rec
    ), src as (
      insert into publication_source_record
        (publication_id, data_source_id, import_run_id, source_record_id, retrieved_at, content_hash)
      select id, (select id from data_source where code = 'europe_pmc'),
             (select id from import_run limit 1), title, now(), 'h' from rec
    )
    insert into disease_publication_link (disease_id, publication_id, mapping_basis, review_status_id)
    select (select id from disease where slug = 'fabry-disease'), id, 'basis',
           (select id from lookup_link_review_status
             where code = case when title = 'needs review one' then 'needs_review' else 'approved' end)
      from rec`);
}

const statuses = async (): Promise<Record<string, string>> =>
  Object.fromEntries(
    (
      await database.query<{ title: string; code: string }>(
        `select p.title, s.code from publication p
           join lookup_record_status s on s.id = p.record_status_id`,
      )
    ).map((row) => [row.title, row.code]),
  );

describe('PB-21 upgrade from Sprint 1', () => {
  it('S2-TC-55 records researchers could see become version v1; the rest wait', async () => {
    database = await createTestDatabase(5);
    await sprint1Data();
    await database.migrateUp();

    const versions = await database.query(
      `select version_label, is_current, publication_count, published_at::text as published_at
         from dataset_version`,
    );
    expect(versions).toEqual([
      {
        version_label: 'v1',
        is_current: true,
        publication_count: 1,
        published_at: expect.stringContaining('2026-12-16'),
      },
    ]);
    expect(await database.query('select title from published_publication')).toEqual([
      { title: 'approved one' },
    ]);
    expect(await statuses()).toEqual({
      'approved one': 'published',
      'needs review one': 'validated',
      'rejected one': 'rejected',
    });
  });

  it('S2-TC-56 the migrations roll back to the Sprint 1 state and apply again', async () => {
    database = await createTestDatabase(5);
    await sprint1Data();
    await database.migrateUp();
    await database.migrateDown(2);
    expect(await statuses()).toEqual({
      'approved one': 'published',
      'needs review one': 'published',
      'rejected one': 'rejected',
    });
    const [gone] = await database.query<{ gone: boolean }>(
      `select to_regclass('resqyn.published_publication') is null as gone`,
    );
    expect(gone!.gone).toBe(true);
    await database.migrateUp();
    expect(await database.query('select title from published_publication')).toHaveLength(1);
  });

  it('S2-TC-57 an empty database gets no version', async () => {
    database = await createTestDatabase();
    expect(await database.query('select * from dataset_version')).toEqual([]);
  });
});
