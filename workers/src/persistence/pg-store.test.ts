import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { mapClinicalTrialsStudy } from '../connectors/clinicaltrials.js';
import { mapEuropePmcRecord } from '../connectors/europe-pmc.js';
import { FABRY } from '../testing/helpers.js';
import { PgImportStore } from './pg-store.js';
import type { Provenance, RunContext } from './store.js';

/**
 * A scripted stand-in for pg.Pool that records every statement. It answers the lookup queries and
 * `returning id` inserts and finds no existing records, so the tests can check WHICH statements a
 * store method issues and in WHICH order. The SQL itself is proven against the real Postgres
 * (docker compose --profile tools run --rm import ...), see docs/sprints/sprint-1/validation-rules.md.
 */
function fakePool(options: { failOn?: RegExp; total?: number } = {}) {
  const log: Array<{ sql: string; params: unknown[] }> = [];
  let nextId = 1;
  const lookupRows = (table: string): Array<{ id: string; code: string }> => {
    const codes: Record<string, string[]> = {
      lookup_record_status: ['draft', 'validated', 'published', 'rejected'],
      lookup_link_review_status: ['proposed', 'needs_review', 'approved', 'rejected'],
      lookup_identifier_type: ['doi', 'pmid', 'pmcid', 'europe_pmc_id', 'nct'],
      lookup_study_phase: ['NA', 'UNKNOWN', 'PHASE2'],
      lookup_study_status: ['COMPLETED', 'UNKNOWN'],
      lookup_study_type: ['INTERVENTIONAL', 'UNKNOWN'],
      lookup_text_level: ['title_only', 'abstract', 'open_access_full_text'],
      lookup_date_precision: ['year', 'month', 'day'],
    };
    return (codes[table] ?? []).map((code) => ({ id: `${table}:${code}`, code }));
  };
  const answer = async (sql: string, params: unknown[] = []) => {
    log.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
    if (options.failOn?.test(sql)) throw new Error('boom');
    const lookup = /^select id, code from (lookup_\w+)$/.exec(sql.trim());
    if (lookup?.[1]) return { rows: lookupRows(lookup[1]), rowCount: 1 };
    if (/^\s*insert into author/.test(sql)) {
      const names = params[0] as string[];
      return {
        rows: names.map((full_name) => ({ id: `author-${full_name}`, full_name })),
        rowCount: names.length,
      };
    }
    if (/as total$/.test(sql.trim())) return { rows: [{ total: options.total ?? 0 }], rowCount: 1 };
    if (/returning id/.test(sql))
      return { rows: [{ id: `id-${nextId++}`, full_name: 'x' }], rowCount: 1 };
    return { rows: [], rowCount: 0 };
  };
  const client = { query: answer, release: () => undefined };
  const pool = { query: answer, connect: async () => client } as unknown as pg.Pool;
  return { pool, log };
}

const run: RunContext = {
  runId: 'run-1',
  source: 'europe_pmc',
  dataSourceId: 'ds-1',
  disease: FABRY,
};
const provenance: Provenance = {
  contentHash: 'hash-1',
  retrievedAt: new Date('2026-12-16T10:00:00Z'),
};
const link = { reviewStatus: 'approved', mappingBasis: 'basis' } as const;
const statements = (log: Array<{ sql: string }>): string[] => log.map((entry) => entry.sql);

const publication = mapEuropePmcRecord({
  id: '123',
  source: 'MED',
  pmid: '123',
  doi: '10.1000/x',
  title: 'A Fabry disease paper',
  authorString: 'Smith A, Jones B.',
  abstractText: 'Abstract.',
  journalInfo: { journal: { title: 'J Test', issn: '1234-5678' } },
  firstPublicationDate: '2024-01-02',
});

describe('PgImportStore.savePublication', () => {
  it('writes in one locked transaction and leaves the record waiting for publication', async () => {
    const { pool, log } = fakePool();
    const outcome = await new PgImportStore(pool).savePublication(
      run,
      publication,
      provenance,
      link,
    );
    expect(outcome).toBe('created');
    const sql = statements(log).filter((s) => !s.startsWith('select id, code from lookup_'));
    expect(sql[0]).toBe('begin');
    expect(sql[1]).toMatch(/^select pg_advisory_xact_lock_shared/);
    expect(sql[2]).toMatch(/^select pg_advisory_xact_lock\(hashtextextended/);
    expect(sql.at(-1)).toBe('commit');
    const find = (pattern: RegExp): number => sql.findIndex((s) => pattern.test(s));
    const insertPublication = find(/^insert into publication \(/);
    for (const pattern of [
      /^insert into publication_identifier/,
      /^insert into publication_author/,
      /^insert into publication_text/,
      /^insert into publication_source_record/,
      /^insert into disease_publication_link/,
    ]) {
      expect(find(pattern)).toBeGreaterThan(insertPublication);
    }
    const insertParams =
      log.find((e) => e.sql.startsWith('insert into publication ('))?.params ?? [];
    expect(insertParams).toContain('lookup_record_status:validated');
    // The importer never publishes and never writes a dataset version.
    expect(log.some((e) => e.params.includes('lookup_record_status:published'))).toBe(false);
    expect(sql.some((s) => /dataset_version/.test(s))).toBe(false);
  });

  it('locks the source record id and every identifier, in a fixed order', async () => {
    const { pool, log } = fakePool();
    await new PgImportStore(pool).savePublication(run, publication, provenance, link);
    const keys = log.find((e) => e.sql.includes('hashtextextended'))?.params[0] as string[];
    expect(keys).toEqual([...keys].sort());
    expect(keys).toContain('publication:pmid:123');
    expect(keys).toContain('publication:doi:10.1000/x');
    expect(keys).toContain('publication:source:ds-1:MED:123');
  });

  it('does not store a new record once the pilot record limit is reached', async () => {
    const { pool, log } = fakePool({ total: 5000 });
    const outcome = await new PgImportStore(pool).savePublication(
      run,
      publication,
      provenance,
      link,
    );
    expect(outcome).toBe('capped');
    const sql = statements(log);
    expect(sql.some((s) => /^insert into publication \(/.test(s))).toBe(false);
    const error = log.find((e) => e.sql.startsWith('insert into import_run_error'));
    expect(error?.params).toContain('PILOT_RECORD_LIMIT');
  });

  it('rolls back when a write fails', async () => {
    const { pool, log } = fakePool({ failOn: /^\s*insert into publication_text/ });
    await expect(
      new PgImportStore(pool).savePublication(run, publication, provenance, link),
    ).rejects.toThrow(/Could not store publication MED:123: boom/);
    const sql = statements(log);
    expect(sql).toContain('rollback');
    expect(sql).not.toContain('commit');
  });

  it('refuses a record without a source record id', async () => {
    const { pool } = fakePool();
    await expect(
      new PgImportStore(pool).savePublication(
        run,
        { ...publication, sourceRecordId: null },
        provenance,
        link,
      ),
    ).rejects.toThrow(/source record id/);
  });
});

describe('PgImportStore.rejectRecord', () => {
  const issue = [{ code: 'PUB_DOI_INVALID', field: 'identifiers.doi', message: 'bad doi' }];

  it('stores a rejected stub with title and provenance only, never identifiers, authors or links', async () => {
    const { pool, log } = fakePool();
    await new PgImportStore(pool).rejectRecord(
      run,
      { ...publication, identifiers: { ...publication.identifiers, doi: 'bad' } },
      provenance,
      issue,
      { id: '123' },
    );
    const sql = statements(log);
    expect(sql.filter((s) => s.startsWith('insert into import_run_error'))).toHaveLength(1);
    const stub = log.find((e) => e.sql.startsWith('insert into publication ('));
    expect(stub?.params).toContain('lookup_record_status:rejected');
    expect(stub?.params).toContain('A Fabry disease paper');
    expect(
      sql.some((s) =>
        /publication_identifier|publication_author|publication_text|disease_publication_link/.test(
          s,
        ),
      ),
    ).toBe(false);
    expect(sql.some((s) => /^insert into publication_source_record/.test(s))).toBe(true);
    expect(sql.some((s) => /published/.test(s) && !s.startsWith('select'))).toBe(false);
    const errorRow = log.find((e) => e.sql.startsWith('insert into import_run_error'));
    expect(errorRow?.params).toEqual([
      'run-1',
      'MED:123',
      'PUB_DOI_INVALID',
      'identifiers.doi: bad doi',
      '{"id":"123"}',
    ]);
  });

  it('writes only error rows for a record without a title', async () => {
    const { pool, log } = fakePool();
    await new PgImportStore(pool).rejectRecord(
      run,
      { ...publication, title: null },
      provenance,
      issue,
      {},
    );
    const writes = statements(log).filter((s) => /^(insert|update|delete)/.test(s));
    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatch(/^insert into import_run_error/);
  });

  it('keeps the title-only rule for studies', async () => {
    const { pool, log } = fakePool();
    const study = mapClinicalTrialsStudy({
      protocolSection: { identificationModule: { nctId: 'NCT123', briefTitle: 'Bad id study' } },
    });
    await new PgImportStore(pool).rejectRecord(
      { ...run, source: 'clinicaltrials_gov' },
      study,
      provenance,
      [{ code: 'STUDY_NCT_INVALID', field: 'nctId', message: 'bad' }],
      {},
    );
    const sql = statements(log);
    expect(sql.some((s) => /^insert into study \(title, record_status_id/.test(s))).toBe(true);
    expect(sql.some((s) => /study_identifier|study_condition|disease_study_link/.test(s))).toBe(
      false,
    );
  });

  it('removes NUL characters that Postgres jsonb cannot hold', async () => {
    const { pool, log } = fakePool();
    await new PgImportStore(pool).rejectRecord(
      run,
      { ...publication, title: null },
      provenance,
      issue,
      { text: 'a\u0000b' },
    );
    const payload = log.find((e) => e.sql.startsWith('insert into import_run_error'))?.params[4];
    expect(payload).toBe('{"text":"ab"}');
  });
});

describe('PgImportStore.saveStudy', () => {
  it('stores an expanded-access status that lookup_study_status lacks as UNKNOWN and warns', async () => {
    const warnings: string[] = [];
    const { pool, log } = fakePool();
    const study = mapClinicalTrialsStudy({
      protocolSection: {
        identificationModule: {
          nctId: 'NCT01476163',
          briefTitle: 'Expanded access for Fabry disease',
        },
        statusModule: { overallStatus: 'AVAILABLE' },
      },
    });
    await new PgImportStore(pool, (m) => warnings.push(m)).saveStudy(
      { ...run, source: 'clinicaltrials_gov' },
      study,
      provenance,
      link,
    );
    const insert = log.find((e) => e.sql.startsWith('insert into study ('));
    expect(insert?.params).toContain('lookup_study_status:UNKNOWN');
    expect(insert?.params).toContain('lookup_study_phase:UNKNOWN'); // missing phase stays "not reported"
    expect(warnings).toHaveLength(1);
  });
});
