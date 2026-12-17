import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  ImportRunError,
  ImportRunSummary,
  LinkReviewItem,
  Page,
  ReviewLinkInput,
  StartImportInput,
  DataSourceCode,
} from '@resqyn/shared';
import { Database } from '../database/database.service.js';
import { IngestionQueue } from './ingestion-queue.service.js';

interface RunRow {
  id: string;
  source_code: DataSourceCode;
  source_name: string;
  disease: string | null;
  query_text: string;
  started_at: Date;
  finished_at: Date | null;
  status: ImportRunSummary['status'];
  records_fetched: number;
  records_valid: number;
  records_invalid: number;
  error_summary: string | null;
}

export function runCode(id: string): string {
  return `IMP-${id.slice(0, 8).toUpperCase()}`;
}

function toRun(row: RunRow): ImportRunSummary {
  return {
    id: row.id,
    code: runCode(row.id),
    source: row.source_name,
    sourceCode: row.source_code,
    disease: row.disease,
    query: row.query_text,
    startedAt: row.started_at.toISOString(),
    finishedAt: row.finished_at ? row.finished_at.toISOString() : null,
    status: row.status,
    fetched: row.records_fetched,
    valid: row.records_valid,
    invalid: row.records_invalid,
    errorSummary: row.error_summary,
  };
}

const LINK_KINDS = ['publication', 'study'] as const;

@Injectable()
export class AdminService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(IngestionQueue) private readonly queue: IngestionQueue,
  ) {}

  async listRuns(page: number, pageSize: number): Promise<Page<ImportRunSummary>> {
    const rows = await this.db.query<RunRow>(
      `select r.id, ds.code as source_code, ds.name as source_name, d.name as disease, r.query_text,
              r.started_at, r.finished_at, r.status, r.records_fetched, r.records_valid, r.records_invalid,
              r.error_summary
       from import_run r
         join data_source ds on ds.id = r.data_source_id
         left join disease d on d.id = r.disease_id
       order by r.started_at desc limit $1 offset $2`,
      [pageSize, (page - 1) * pageSize],
    );
    const [{ count } = { count: 0 }] = await this.db.query<{ count: number }>(
      `select count(*)::int as count from import_run`,
    );
    return { items: rows.map(toRun), total: count, page, pageSize };
  }

  async runErrors(runId: string): Promise<{ total: number; errors: ImportRunError[] }> {
    if (!/^[0-9a-f-]{36}$/i.test(runId))
      throw new NotFoundException({ message: 'Import run not found', code: 'not_found' });
    const [errors, totals] = await Promise.all([
      this.db.query<{
        id: string;
        error_code: string;
        source_record_ref: string | null;
        message: string;
      }>(
        `select id, error_code, source_record_ref, message from import_run_error
         where import_run_id = $1 order by created_at limit 100`,
        [runId],
      ),
      this.db.one<{ count: number }>(
        `select count(*)::int as count from import_run_error where import_run_id = $1`,
        [runId],
      ),
    ]);
    return {
      total: totals?.count ?? 0,
      errors: errors.map((error) => ({
        id: error.id,
        errorCode: error.error_code,
        recordRef: error.source_record_ref,
        message: error.message,
      })),
    };
  }

  async startImport(input: StartImportInput, userId: string): Promise<{ jobId: string }> {
    if (input.diseaseSlug) {
      const disease = await this.db.one(`select 1 from disease where slug = $1`, [
        input.diseaseSlug,
      ]);
      if (!disease) {
        throw new BadRequestException({
          message: 'Validation failed',
          issues: [{ path: 'diseaseSlug', message: 'Unknown disease' }],
        });
      }
    }
    const jobId = await this.queue.enqueue({
      source: input.source,
      query: input.diseaseSlug ?? 'all-pilot-diseases',
      ...(input.diseaseSlug ? { diseaseSlug: input.diseaseSlug } : {}),
      requestedBy: userId,
    });
    await this.db.query(
      `insert into audit_log (actor_user_id, action, entity_table, detail) values ($1, 'import.start', 'import_run', $2)`,
      [
        userId,
        JSON.stringify({ source: input.source, diseaseSlug: input.diseaseSlug ?? null, jobId }),
      ],
    );
    return { jobId };
  }

  /** Links that still need a human decision: uncertain mappings stay unpublished until reviewed. */
  async pendingLinks(): Promise<LinkReviewItem[]> {
    const rows = await this.db.query<{
      id: string;
      kind: 'publication' | 'study';
      disease_slug: string;
      disease_name: string;
      record_id: string;
      record_title: string;
      subtitle: string | null;
      mapping_basis: string;
      status: LinkReviewItem['status'];
    }>(
      `select * from (
         select l.id, 'publication'::text as kind, d.slug as disease_slug, d.name as disease_name,
                p.id as record_id, p.title as record_title,
                (select upper(t.code) || ' ' || i.value from publication_identifier i
                   join lookup_identifier_type t on t.id = i.identifier_type_id
                  where i.publication_id = p.id order by array_position(array['pmid','pmcid','doi'], t.code) limit 1) as subtitle,
                l.mapping_basis, rs.code as status, l.created_at
         from disease_publication_link l
           join disease d on d.id = l.disease_id
           join publication p on p.id = l.publication_id
           join lookup_link_review_status rs on rs.id = l.review_status_id
         where rs.code in ('needs_review', 'proposed')
         union all
         select l.id, 'study', d.slug, d.name, s.id, s.title,
                (select i.value from study_identifier i where i.study_id = s.id limit 1),
                l.mapping_basis, rs.code, l.created_at
         from disease_study_link l
           join disease d on d.id = l.disease_id
           join study s on s.id = l.study_id
           join lookup_link_review_status rs on rs.id = l.review_status_id
         where rs.code in ('needs_review', 'proposed')
       ) pending
       order by pending.disease_name, pending.kind, pending.created_at
       limit 200`,
    );
    return rows.map((row) => ({
      id: row.id,
      kind: row.kind,
      disease: { slug: row.disease_slug, name: row.disease_name },
      recordId: row.record_id,
      recordTitle: row.record_title,
      recordSubtitle: row.subtitle ?? '',
      mappingBasis: row.mapping_basis,
      status: row.status,
    }));
  }

  async pendingLinkCount(): Promise<number> {
    const row = await this.db.one<{ count: number }>(
      `select (
         (select count(*) from disease_publication_link l join lookup_link_review_status s on s.id = l.review_status_id
            where s.code in ('needs_review','proposed'))
       + (select count(*) from disease_study_link l join lookup_link_review_status s on s.id = l.review_status_id
            where s.code in ('needs_review','proposed')))::int as count`,
    );
    return row?.count ?? 0;
  }

  async reviewLink(
    kind: string,
    id: string,
    input: ReviewLinkInput,
    userId: string,
  ): Promise<void> {
    if (!(LINK_KINDS as readonly string[]).includes(kind) || !/^[0-9a-f-]{36}$/i.test(id)) {
      throw new NotFoundException({ message: 'Link not found', code: 'not_found' });
    }
    const table = kind === 'publication' ? 'disease_publication_link' : 'disease_study_link';
    const updated = await this.db.query<{ id: string }>(
      `update ${table} set review_status_id = (select id from lookup_link_review_status where code = $2),
                           reviewed_by = $3, reviewed_at = now()
       where id = $1 returning id`,
      [id, input.decision, userId],
    );
    if (updated.length === 0)
      throw new NotFoundException({ message: 'Link not found', code: 'not_found' });
    await this.db.query(
      `insert into audit_log (actor_user_id, action, entity_table, entity_id, detail)
       values ($1, 'link.review', $2, $3, $4)`,
      [userId, table, id, JSON.stringify({ decision: input.decision })],
    );
  }
}
