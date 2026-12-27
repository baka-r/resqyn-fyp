import { PUBLISH_LOCK_KEY, RECORD_CAP } from '@resqyn/shared';
import type pg from 'pg';
import type {
  DiseaseContext,
  LinkDecision,
  MappedPublication,
  MappedRecord,
  MappedStudy,
  UpsertOutcome,
  ValidationIssue,
} from '../domain/types.js';
import type { ImportStore, Provenance, RunContext, RunFinish, RunStart } from './store.js';

type Client = pg.PoolClient;

/** Advisory lock held while a new record is counted and inserted, so the cap cannot be overshot. */
const RECORD_CAP_LOCK_KEY = 7273002;

const CAP_ISSUE: ValidationIssue = {
  code: 'PILOT_RECORD_LIMIT',
  field: 'record',
  message: `the pilot limit of ${RECORD_CAP} publications and studies is reached; not stored`,
};

/** A run still "running" after this long belongs to a process that died. */
const STALE_RUN_HOURS = 2;

interface Lookups {
  recordStatus: Map<string, string>;
  linkStatus: Map<string, string>;
  identifierType: Map<string, string>;
  phase: Map<string, string>;
  studyStatus: Map<string, string>;
  studyType: Map<string, string>;
  textLevel: Map<string, string>;
  datePrecision: Map<string, string>;
}

interface Existing {
  entityId: string;
  status: string;
  /** Latest source_record row of this source record id, if the match came through it. */
  sourceRow: { id: string; contentHash: string } | null;
}

/** Table names of the two evidence types, so the upsert logic is written once. */
const PUBLICATION = {
  entity: 'publication',
  fk: 'publication_id',
  sourceRecord: 'publication_source_record',
  link: 'disease_publication_link',
} as const;
const STUDY = {
  entity: 'study',
  fk: 'study_id',
  sourceRecord: 'study_source_record',
  link: 'disease_study_link',
} as const;
type EvidenceTables = typeof PUBLICATION | typeof STUDY;

function requireId(map: Map<string, string>, code: string, what: string): string {
  const id = map.get(code);
  if (!id) throw new Error(`Lookup value "${code}" is missing from ${what}`);
  return id;
}

/** JSON text for a jsonb parameter; Postgres rejects the \u0000 escape, so it is removed. */
function jsonParam(value: unknown): string {
  return JSON.stringify(value ?? null).replace(/\\u0000/g, '');
}

export class PgImportStore implements ImportStore {
  private lookupCache: Lookups | null = null;
  private readonly journalCache = new Map<string, string>();
  private readonly authorCache = new Map<string, string>();

  constructor(
    private readonly pool: pg.Pool,
    private readonly onWarning: (message: string) => void = () => undefined,
  ) {}

  // ------------------------------------------------------------------ transactions and lookups

  /**
   * One write transaction. It holds the publication lock shared, so a dataset version being
   * published sees each record either completely or not at all. `keys` are locked for the
   * transaction, so two imports of the same record cannot both create it; they are sorted to rule
   * out deadlocks.
   */
  private async tx<T>(keys: string[], work: (client: Client) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('begin');
      await client.query('select pg_advisory_xact_lock_shared($1)', [PUBLISH_LOCK_KEY]);
      await client.query(
        'select pg_advisory_xact_lock(hashtextextended(k, 0)) from unnest($1::text[]) as k',
        [[...new Set(keys)].sort()],
      );
      const result = await work(client);
      await client.query('commit');
      return result;
    } catch (error) {
      await client.query('rollback').catch(() => undefined);
      // Ids cached inside the rolled-back transaction may no longer exist.
      this.journalCache.clear();
      this.authorCache.clear();
      throw error;
    } finally {
      client.release();
    }
  }

  private async lookups(): Promise<Lookups> {
    if (this.lookupCache) return this.lookupCache;
    const load = async (table: string): Promise<Map<string, string>> => {
      const result = await this.pool.query<{ id: string; code: string }>(
        `select id, code from ${table}`,
      );
      return new Map(result.rows.map((row) => [row.code, row.id]));
    };
    this.lookupCache = {
      recordStatus: await load('lookup_record_status'),
      linkStatus: await load('lookup_link_review_status'),
      identifierType: await load('lookup_identifier_type'),
      phase: await load('lookup_study_phase'),
      studyStatus: await load('lookup_study_status'),
      studyType: await load('lookup_study_type'),
      textLevel: await load('lookup_text_level'),
      datePrecision: await load('lookup_date_precision'),
    };
    return this.lookupCache;
  }

  // ------------------------------------------------------------------ diseases and runs

  async getDisease(slug: string): Promise<DiseaseContext | null> {
    const diseases = await this.loadDiseases('where d.slug = $1', [slug]);
    return diseases[0] ?? null;
  }

  async listPilotDiseases(): Promise<DiseaseContext[]> {
    return this.loadDiseases('where d.in_pilot', []);
  }

  private async loadDiseases(where: string, params: unknown[]): Promise<DiseaseContext[]> {
    const result = await this.pool.query<{
      id: string;
      slug: string;
      name: string;
      synonyms: string[];
    }>(
      `select d.id, d.slug, d.name,
              coalesce(array_agg(s.synonym order by s.synonym) filter (where s.id is not null), '{}') as synonyms
         from disease d
         left join disease_synonym s on s.disease_id = d.id and s.reviewed
         ${where}
         group by d.id order by d.name`,
      params,
    );
    return result.rows;
  }

  async startRun(start: RunStart): Promise<RunContext> {
    const source = await this.pool.query<{ id: string }>(
      'select id from data_source where code = $1',
      [start.source],
    );
    const dataSourceId = source.rows[0]?.id;
    if (!dataSourceId) throw new Error(`Data source "${start.source}" is not registered`);
    const run = await this.pool.query<{ id: string }>(
      `insert into import_run
         (data_source_id, started_by, query_text, window_start, window_end, status,
          disease_id)
       values ($1, $2, $3, $4, $5, 'running', $6) returning id`,
      [
        dataSourceId,
        start.requestedBy ?? null,
        start.queryText,
        start.window.start,
        start.window.end,
        start.disease.id,
      ],
    );
    const runId = run.rows[0]?.id;
    if (!runId) throw new Error('import_run insert returned no id');
    return {
      runId,
      source: start.source,
      dataSourceId,
      disease: start.disease,
    };
  }

  async finishRun(run: RunContext, finish: RunFinish): Promise<void> {
    await this.pool.query(
      `update import_run
          set status = $2, finished_at = now(), records_fetched = $3, records_valid = $4,
              records_invalid = $5, records_created = $6, records_updated = $7,
              records_unchanged = $8, error_summary = $9
        where id = $1`,
      [
        run.runId,
        finish.status,
        finish.fetched,
        finish.valid,
        finish.invalid,
        finish.created,
        finish.updated,
        finish.unchanged,
        finish.errorSummary,
      ],
    );
  }

  /** Closes runs left "running" by a process that was stopped mid-import. Returns how many. */
  async failStaleRuns(): Promise<number> {
    const result = await this.pool.query(
      `update import_run
          set status = 'failed', finished_at = now(),
              error_summary = 'The run was interrupted before it finished.'
        where status = 'running' and started_at < now() - make_interval(hours => $1)`,
      [STALE_RUN_HOURS],
    );
    return result.rowCount ?? 0;
  }

  // ------------------------------------------------------------------ shared helpers

  private async findExisting(
    client: Client,
    tables: EvidenceTables,
    run: RunContext,
    sourceRecordId: string,
    identifiers: Array<{ type: string; value: string }>,
  ): Promise<Existing | null> {
    const bySource = await client.query<{
      source_row: string;
      entity_id: string;
      content_hash: string;
      status: string;
    }>(
      `select r.id as source_row, r.${tables.fk} as entity_id, r.content_hash, s.code as status
         from ${tables.sourceRecord} r
         join ${tables.entity} e on e.id = r.${tables.fk}
         join lookup_record_status s on s.id = e.record_status_id
        where r.data_source_id = $1 and r.source_record_id = $2
        order by r.retrieved_at desc, r.created_at desc limit 1`,
      [run.dataSourceId, sourceRecordId],
    );
    const source = bySource.rows[0];
    if (source) {
      return {
        entityId: source.entity_id,
        status: source.status,
        sourceRow: { id: source.source_row, contentHash: source.content_hash },
      };
    }
    if (identifiers.length === 0) return null;
    const lookups = await this.lookups();
    const typeIds = identifiers.map((i) =>
      requireId(lookups.identifierType, i.type, 'lookup_identifier_type'),
    );
    const values = identifiers.map((i) => i.value);
    const byIdentifier = await client.query<{ entity_id: string; type_id: string; status: string }>(
      `select i.${tables.fk} as entity_id, i.identifier_type_id as type_id, s.code as status
         from ${tables.entity}_identifier i
         join unnest($1::uuid[], $2::text[]) as k(type_id, value)
           on i.identifier_type_id = k.type_id and i.value = k.value
         join ${tables.entity} e on e.id = i.${tables.fk}
         join lookup_record_status s on s.id = e.record_status_id`,
      [typeIds, values],
    );
    // Priority follows the order of `identifiers` (strongest first).
    for (const typeId of typeIds) {
      const match = byIdentifier.rows.find((row) => row.type_id === typeId);
      if (match) return { entityId: match.entity_id, status: match.status, sourceRow: null };
    }
    return null;
  }

  private async upsertSourceRecord(
    client: Client,
    tables: EvidenceTables,
    run: RunContext,
    entityId: string,
    sourceRecordId: string,
    sourceUpdatedOn: string | null,
    provenance: Provenance,
  ): Promise<void> {
    await client.query(
      `insert into ${tables.sourceRecord}
         (${tables.fk}, data_source_id, import_run_id, source_record_id, source_updated_on,
          retrieved_at, content_hash)
       values ($1, $2, $3, $4, $5, $6, $7)
       on conflict (data_source_id, source_record_id, content_hash) do update
         set retrieved_at = excluded.retrieved_at, import_run_id = excluded.import_run_id,
             source_updated_on = excluded.source_updated_on, ${tables.fk} = excluded.${tables.fk}`,
      [
        entityId,
        run.dataSourceId,
        run.runId,
        sourceRecordId,
        sourceUpdatedOn,
        provenance.retrievedAt,
        provenance.contentHash,
      ],
    );
  }

  /** Creates or refreshes the disease link; a link a person reviewed is never touched. */
  private async upsertLink(
    client: Client,
    tables: EvidenceTables,
    run: RunContext,
    entityId: string,
    link: LinkDecision,
  ): Promise<void> {
    const lookups = await this.lookups();
    const statusId = requireId(lookups.linkStatus, link.reviewStatus, 'lookup_link_review_status');
    await client.query(
      `insert into ${tables.link} (disease_id, ${tables.fk}, mapping_basis, review_status_id)
       values ($1, $2, $3, $4)
       on conflict (disease_id, ${tables.fk}) do update
         set mapping_basis = excluded.mapping_basis, review_status_id = excluded.review_status_id
       where ${tables.link}.reviewed_by is null
         and (${tables.link}.mapping_basis, ${tables.link}.review_status_id)
             is distinct from (excluded.mapping_basis, excluded.review_status_id)`,
      [run.disease.id, entityId, link.mappingBasis, statusId],
    );
  }

  private async bumpSourceRecord(
    client: Client,
    tables: EvidenceTables,
    run: RunContext,
    sourceRowId: string,
    provenance: Provenance,
  ): Promise<void> {
    await client.query(
      `update ${tables.sourceRecord} set retrieved_at = $2, import_run_id = $3 where id = $1`,
      [sourceRowId, provenance.retrievedAt, run.runId],
    );
  }

  private async recordIssues(
    client: Client,
    run: RunContext,
    record: MappedRecord,
    issues: ValidationIssue[],
    rawPayload: unknown,
  ): Promise<void> {
    const payload = jsonParam(rawPayload);
    for (const issue of issues) {
      await client.query(
        `insert into import_run_error (import_run_id, source_record_ref, error_code, message, raw_payload)
         values ($1, $2, $3, $4, $5::jsonb)`,
        [run.runId, record.sourceRecordId, issue.code, `${issue.field}: ${issue.message}`, payload],
      );
    }
  }

  /** True when the pilot holds no room for another publication or study. Locks until commit. */
  private async atRecordCap(client: Client): Promise<boolean> {
    await client.query('select pg_advisory_xact_lock($1)', [RECORD_CAP_LOCK_KEY]);
    const result = await client.query<{ total: number }>(
      `select (select count(*) from publication)::int + (select count(*) from study)::int as total`,
    );
    return (result.rows[0]?.total ?? 0) >= RECORD_CAP;
  }

  // ------------------------------------------------------------------ publications

  private async journalId(
    client: Client,
    journal: { title: string; issn: string | null },
  ): Promise<string> {
    const key = `${journal.title}\u0000${journal.issn ?? ''}`;
    const cached = this.journalCache.get(key);
    if (cached) return cached;
    // unique (name, issn) does not deduplicate a NULL issn, so the lookup is explicit.
    const found = await client.query<{ id: string }>(
      'select id from journal where name = $1 and issn is not distinct from $2 order by created_at limit 1',
      [journal.title, journal.issn],
    );
    let id = found.rows[0]?.id;
    if (!id) {
      const created = await client.query<{ id: string }>(
        'insert into journal (name, issn) values ($1, $2) returning id',
        [journal.title, journal.issn],
      );
      id = created.rows[0]?.id;
    }
    if (!id) throw new Error('journal insert returned no id');
    this.journalCache.set(key, id);
    return id;
  }

  private async replaceAuthors(
    client: Client,
    publicationId: string,
    authors: string[],
  ): Promise<void> {
    const names = [...new Set(authors)];
    await client.query('delete from publication_author where publication_id = $1', [publicationId]);
    if (names.length === 0) return;
    const missing = names.filter((name) => !this.authorCache.has(name));
    if (missing.length > 0) {
      const created = await client.query<{ id: string; full_name: string }>(
        'insert into author (full_name) select unnest($1::text[]) returning id, full_name',
        [missing],
      );
      for (const row of created.rows) this.authorCache.set(row.full_name, row.id);
    }
    const ids = names.map((name) => {
      const id = this.authorCache.get(name);
      if (!id) throw new Error(`author "${name}" was not created`);
      return id;
    });
    await client.query(
      `insert into publication_author (publication_id, author_id, position)
       select $1, a.author_id, a.position
         from unnest($2::uuid[], $3::int[]) as a(author_id, position)`,
      [publicationId, ids, names.map((_, index) => index + 1)],
    );
  }

  async savePublication(
    run: RunContext,
    record: MappedPublication,
    provenance: Provenance,
    link: LinkDecision,
  ): Promise<UpsertOutcome> {
    const sourceRecordId = record.sourceRecordId;
    if (!sourceRecordId)
      throw new Error('savePublication needs a source record id (validate first)');
    const lookups = await this.lookups();
    const candidates: Array<{ type: string; value: string | null }> = [
      { type: 'pmid', value: record.identifiers.pmid },
      { type: 'pmcid', value: record.identifiers.pmcid },
      { type: 'doi', value: record.identifiers.doi },
      { type: 'europe_pmc_id', value: record.identifiers.europePmcId },
    ];
    const identifiers = candidates.flatMap((c) =>
      c.value === null ? [] : [{ type: c.type, value: c.value }],
    );
    const keys = [
      `publication:source:${run.dataSourceId}:${sourceRecordId}`,
      ...identifiers.map((i) => `publication:${i.type}:${i.value}`),
      ...(record.journal ? [`journal:${record.journal.title}:${record.journal.issn ?? ''}`] : []),
    ];
    try {
      return await this.tx(keys, async (client) => {
        const existing = await this.findExisting(
          client,
          PUBLICATION,
          run,
          sourceRecordId,
          identifiers,
        );
        if (
          existing?.sourceRow &&
          existing.sourceRow.contentHash === provenance.contentHash &&
          existing.status !== 'rejected'
        ) {
          await this.bumpSourceRecord(client, PUBLICATION, run, existing.sourceRow.id, provenance);
          await this.upsertLink(client, PUBLICATION, run, existing.entityId, link);
          return 'unchanged';
        }

        if (!existing && (await this.atRecordCap(client))) {
          await this.recordIssues(client, run, record, [CAP_ISSUE], null);
          return 'capped';
        }

        const journalId = record.journal ? await this.journalId(client, record.journal) : null;
        const date = record.publicationDate;
        const fields = [
          record.title,
          journalId,
          date?.value ?? null,
          date?.precision
            ? requireId(lookups.datePrecision, date.precision, 'lookup_date_precision')
            : null,
          record.sourceUrl,
          // New or changed: it waits for the next published dataset version.
          requireId(lookups.recordStatus, 'validated', 'lookup_record_status'),
          requireId(lookups.textLevel, record.textLevel, 'lookup_text_level'),
        ];
        let publicationId = existing?.entityId;
        let outcome: UpsertOutcome;
        if (publicationId) {
          await client.query(
            `update publication set title = $2, journal_id = $3, published_on = $4, date_precision_id = $5,
                    source_url = $6, record_status_id = $7, text_level_id = $8
              where id = $1`,
            [publicationId, ...fields],
          );
          outcome = 'updated';
        } else {
          const created = await client.query<{ id: string }>(
            `insert into publication (title, journal_id, published_on, date_precision_id, source_url,
                                      record_status_id, text_level_id)
             values ($1, $2, $3, $4, $5, $6, $7) returning id`,
            fields,
          );
          publicationId = created.rows[0]?.id;
          outcome = 'created';
        }
        if (!publicationId) throw new Error('publication insert returned no id');

        for (const identifier of identifiers) {
          await client.query(
            `insert into publication_identifier (publication_id, identifier_type_id, value)
             values ($1, $2, $3) on conflict (identifier_type_id, value) do nothing`,
            [
              publicationId,
              requireId(lookups.identifierType, identifier.type, 'lookup_identifier_type'),
              identifier.value,
            ],
          );
        }
        await this.replaceAuthors(client, publicationId, record.authors);
        const abstractLevel = requireId(lookups.textLevel, 'abstract', 'lookup_text_level');
        if (record.abstract) {
          await client.query(
            `insert into publication_text (publication_id, text_level_id, body) values ($1, $2, $3)
             on conflict (publication_id, text_level_id) do update set body = excluded.body`,
            [publicationId, abstractLevel, record.abstract],
          );
        } else {
          await client.query(
            'delete from publication_text where publication_id = $1 and text_level_id = $2',
            [publicationId, abstractLevel],
          );
        }
        await this.upsertSourceRecord(
          client,
          PUBLICATION,
          run,
          publicationId,
          sourceRecordId,
          record.sourceUpdatedOn,
          provenance,
        );
        await this.upsertLink(client, PUBLICATION, run, publicationId, link);
        return outcome;
      });
    } catch (error) {
      throw new Error(
        `Could not store publication ${sourceRecordId}: ${(error as Error).message}`,
        { cause: error },
      );
    }
  }

  // ------------------------------------------------------------------ studies

  async saveStudy(
    run: RunContext,
    record: MappedStudy,
    provenance: Provenance,
    link: LinkDecision,
  ): Promise<UpsertOutcome> {
    const sourceRecordId = record.sourceRecordId;
    if (!sourceRecordId || !record.nctId)
      throw new Error('saveStudy needs an NCT id (validate first)');
    const nctId = record.nctId;
    const lookups = await this.lookups();
    const keys = [`study:source:${run.dataSourceId}:${sourceRecordId}`, `study:nct:${nctId}`];
    try {
      return await this.tx(keys, async (client) => {
        const existing = await this.findExisting(client, STUDY, run, sourceRecordId, [
          { type: 'nct', value: nctId },
        ]);
        if (
          existing?.sourceRow &&
          existing.sourceRow.contentHash === provenance.contentHash &&
          existing.status !== 'rejected'
        ) {
          await this.bumpSourceRecord(client, STUDY, run, existing.sourceRow.id, provenance);
          await this.upsertLink(client, STUDY, run, existing.entityId, link);
          return 'unchanged';
        }

        if (!existing && (await this.atRecordCap(client))) {
          await this.recordIssues(client, run, record, [CAP_ISSUE], null);
          return 'capped';
        }

        let statusId = lookups.studyStatus.get(record.status);
        if (!statusId) {
          // A valid source status that lookup_study_status does not have yet: keep the record, mark
          // the status as unknown rather than guessing, and say so.
          this.onWarning(
            `Study ${nctId}: status ${record.status} is not in lookup_study_status; stored as UNKNOWN`,
          );
          statusId = requireId(lookups.studyStatus, 'UNKNOWN', 'lookup_study_status');
        }
        const start = record.startDate;
        const completion = record.completionDate;
        const fields = [
          record.title,
          requireId(lookups.studyType, record.studyType, 'lookup_study_type'),
          requireId(lookups.phase, record.phase, 'lookup_study_phase'),
          statusId,
          start?.value ?? null,
          start?.precision
            ? requireId(lookups.datePrecision, start.precision, 'lookup_date_precision')
            : null,
          completion?.value ?? null,
          completion?.precision
            ? requireId(lookups.datePrecision, completion.precision, 'lookup_date_precision')
            : null,
          record.sourceUrl,
          requireId(lookups.recordStatus, 'validated', 'lookup_record_status'),
        ];
        let studyId = existing?.entityId;
        let outcome: UpsertOutcome;
        if (studyId) {
          await client.query(
            `update study set title = $2, study_type_id = $3, phase_id = $4, status_id = $5, start_on = $6,
                    start_date_precision_id = $7, completion_on = $8, completion_date_precision_id = $9,
                    source_url = $10, record_status_id = $11
              where id = $1`,
            [studyId, ...fields],
          );
          outcome = 'updated';
        } else {
          const created = await client.query<{ id: string }>(
            `insert into study (title, study_type_id, phase_id, status_id, start_on, start_date_precision_id,
                                completion_on, completion_date_precision_id, source_url,
                                record_status_id)
             values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning id`,
            fields,
          );
          studyId = created.rows[0]?.id;
          outcome = 'created';
        }
        if (!studyId) throw new Error('study insert returned no id');

        await client.query(
          `insert into study_identifier (study_id, identifier_type_id, value) values ($1, $2, $3)
           on conflict (identifier_type_id, value) do nothing`,
          [studyId, requireId(lookups.identifierType, 'nct', 'lookup_identifier_type'), nctId],
        );
        await client.query('delete from study_condition where study_id = $1', [studyId]);
        if (record.conditions.length > 0) {
          await client.query(
            `insert into study_condition (study_id, condition_text)
             select $1, c from unnest($2::text[]) as c on conflict (study_id, condition_text) do nothing`,
            [studyId, record.conditions],
          );
        }
        await this.upsertSourceRecord(
          client,
          STUDY,
          run,
          studyId,
          sourceRecordId,
          record.sourceUpdatedOn,
          provenance,
        );
        await this.upsertLink(client, STUDY, run, studyId, link);
        return outcome;
      });
    } catch (error) {
      throw new Error(`Could not store study ${sourceRecordId}: ${(error as Error).message}`, {
        cause: error,
      });
    }
  }

  // ------------------------------------------------------------------ invalid records

  async rejectRecord(
    run: RunContext,
    record: MappedRecord,
    provenance: Provenance,
    issues: ValidationIssue[],
    rawPayload: unknown,
  ): Promise<void> {
    const tables = record.kind === 'publication' ? PUBLICATION : STUDY;
    const keys = [`${tables.entity}:source:${run.dataSourceId}:${record.sourceRecordId ?? ''}`];
    await this.tx(keys, async (client) => {
      await this.recordIssues(client, run, record, issues, rawPayload);
      const title = record.title?.trim();
      const sourceRecordId = record.sourceRecordId?.trim();
      if (!title || !sourceRecordId) return; // nothing to keep: the error rows are the whole record

      const lookups = await this.lookups();
      const existing = await this.findExisting(client, tables, run, sourceRecordId, []);
      // A valid record keeps its last valid version; a bad new version of it is only reported,
      // never published and never allowed to hide the good one.
      if (existing && existing.status !== 'rejected') return;

      let entityId = existing?.entityId;
      if (existing?.sourceRow && existing.sourceRow.contentHash === provenance.contentHash) {
        await this.bumpSourceRecord(client, tables, run, existing.sourceRow.id, provenance);
        return;
      }
      const rejectedId = requireId(lookups.recordStatus, 'rejected', 'lookup_record_status');
      if (entityId) {
        await client.query(`update ${tables.entity} set title = $2 where id = $1`, [
          entityId,
          title,
        ]);
      } else if (await this.atRecordCap(client)) {
        return; // the error rows are kept; no room for a stub
      } else if (record.kind === 'publication') {
        const created = await client.query<{ id: string }>(
          `insert into publication (title, record_status_id, text_level_id)
           values ($1, $2, $3) returning id`,
          [title, rejectedId, requireId(lookups.textLevel, 'title_only', 'lookup_text_level')],
        );
        entityId = created.rows[0]?.id;
      } else {
        const created = await client.query<{ id: string }>(
          'insert into study (title, record_status_id) values ($1, $2) returning id',
          [title, rejectedId],
        );
        entityId = created.rows[0]?.id;
      }
      if (!entityId) throw new Error('rejected record insert returned no id');
      await this.upsertSourceRecord(
        client,
        tables,
        run,
        entityId,
        sourceRecordId,
        record.sourceUpdatedOn,
        provenance,
      );
    });
  }
}
