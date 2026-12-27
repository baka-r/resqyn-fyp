import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PUBLISH_LOCK_KEY,
  type DataSourceCode,
  type ImportRunError,
  type ImportRunSummary,
  type LinkListQuery,
  type LinkReviewItem,
  type LinkReviewPage,
  type Page,
  type ReviewLinkInput,
  type StartImportInput,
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
  records_created: number | null;
  records_updated: number | null;
  records_unchanged: number | null;
  window_start: string | null;
  window_end: string | null;
  source_updated_on: string | null;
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
    created: row.records_created,
    updated: row.records_updated,
    unchanged: row.records_unchanged,
    windowStart: row.window_start,
    windowEnd: row.window_end,
    sourceUpdatedOn: row.source_updated_on,
    errorSummary: row.error_summary,
  };
}

interface LinkRow {
  id: string;
  kind: 'publication' | 'study';
  disease_slug: string;
  disease_name: string;
  record_id: string;
  record_title: string;
  subtitle: string | null;
  mapping_basis: string;
  status: LinkReviewItem['status'];
  source_url: string | null;
  reviewed_by: string | null;
  reviewed_at: Date | null;
}

const LINK_KINDS = ['publication', 'study'] as const;
const PENDING = `('needs_review', 'proposed')`;

/** Both link tables as one list, for the review screen (S12). */
const linkRows = (condition: string): string => `
  select l.id, 'publication'::text as kind, d.slug as disease_slug, d.name as disease_name,
         p.id as record_id, p.title as record_title,
         (select upper(t.code) || ' ' || i.value from publication_identifier i
            join lookup_identifier_type t on t.id = i.identifier_type_id
           where i.publication_id = p.id
           order by array_position(array['pmid','pmcid','doi'], t.code) limit 1) as subtitle,
         l.mapping_basis, rs.code as status, l.created_at, p.source_url,
         coalesce(u.display_name, u.email) as reviewed_by, l.reviewed_at
    from disease_publication_link l
    join disease d on d.id = l.disease_id
    join publication p on p.id = l.publication_id
    join lookup_link_review_status rs on rs.id = l.review_status_id
    left join app_user u on u.id = l.reviewed_by
   where ${condition}
  union all
  select l.id, 'study', d.slug, d.name, s.id, s.title,
         (select i.value from study_identifier i where i.study_id = s.id order by i.value limit 1),
         l.mapping_basis, rs.code, l.created_at, s.source_url,
         coalesce(u.display_name, u.email), l.reviewed_at
    from disease_study_link l
    join disease d on d.id = l.disease_id
    join study s on s.id = l.study_id
    join lookup_link_review_status rs on rs.id = l.review_status_id
    left join app_user u on u.id = l.reviewed_by
   where ${condition}`;

const notFound = (what: string) =>
  new NotFoundException({ message: `${what} not found`, code: 'not_found' });

@Injectable()
export class AdminService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(IngestionQueue) private readonly queue: IngestionQueue,
  ) {}

  async listRuns(page: number, pageSize: number): Promise<Page<ImportRunSummary>> {
    const rows = await this.db.query<RunRow>(
      `select r.id, ds.code as source_code, ds.name as source_name, d.name as disease, r.query_text,
              r.started_at, r.finished_at, r.status, r.records_fetched, r.records_valid,
              r.records_invalid, r.records_created, r.records_updated, r.records_unchanged,
              r.window_start::text as window_start, r.window_end::text as window_end,
              (select max(x.source_updated_on)::text from (
                  select source_updated_on from publication_source_record where import_run_id = r.id
                  union all
                  select source_updated_on from study_source_record where import_run_id = r.id
                ) x) as source_updated_on,
              r.error_summary
       from import_run r
         join data_source ds on ds.id = r.data_source_id
         left join disease d on d.id = r.disease_id
       order by r.started_at desc, r.id limit $1 offset $2`,
      [pageSize, (page - 1) * pageSize],
    );
    const total = await this.db.one<{ count: number }>(
      `select count(*)::int as count from import_run`,
    );
    return { items: rows.map(toRun), total: total?.count ?? 0, page, pageSize };
  }

  async runErrors(
    runId: string,
    page: number,
    pageSize: number,
  ): Promise<Page<ImportRunError> & { errors: ImportRunError[] }> {
    const run = await this.db.one(`select 1 from import_run where id = $1`, [runId]);
    if (!run) throw notFound('Import run');
    const [rows, totals] = await Promise.all([
      this.db.query<{
        id: string;
        error_code: string;
        source_record_ref: string | null;
        message: string;
      }>(
        `select id, error_code, source_record_ref, message from import_run_error
          where import_run_id = $1 order by created_at, id limit $2 offset $3`,
        [runId, pageSize, (page - 1) * pageSize],
      ),
      this.db.one<{ count: number }>(
        `select count(*)::int as count from import_run_error where import_run_id = $1`,
        [runId],
      ),
    ]);
    const errors = rows.map((error) => ({
      id: error.id,
      errorCode: error.error_code,
      recordRef: error.source_record_ref,
      message: error.message,
    }));
    return { items: errors, errors, total: totals?.count ?? 0, page, pageSize };
  }

  async startImport(input: StartImportInput, userId: string): Promise<{ jobId: string }> {
    if (input.diseaseSlug) {
      const disease = await this.db.one(`select 1 from disease where slug = $1 and in_pilot`, [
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
      `insert into audit_log (actor_user_id, action, entity_table, detail)
       values ($1, 'import.start', 'import_run', $2)`,
      [
        userId,
        JSON.stringify({ source: input.source, diseaseSlug: input.diseaseSlug ?? null, jobId }),
      ],
    );
    return { jobId };
  }

  /** Links waiting for a decision (uncertain mappings stay unpublished), or those already decided. */
  async links(query: LinkListQuery): Promise<LinkReviewPage> {
    const pending = query.status === 'pending';
    const condition = pending
      ? `rs.code in ${PENDING}`
      : `rs.code in ('approved', 'rejected') and l.reviewed_at is not null`;
    const order = pending
      ? 'disease_name, kind, created_at, id'
      : 'reviewed_at desc, disease_name, id';
    const [rows, total, waiting] = await Promise.all([
      this.db.query<LinkRow>(
        `select * from (${linkRows(condition)}) links order by ${order} limit $1 offset $2`,
        [query.pageSize, (query.page - 1) * query.pageSize],
      ),
      this.db.one<{ count: number }>(
        `select count(*)::int as count from (${linkRows(condition)}) links`,
      ),
      this.db.one<{ count: number }>(
        `select count(*)::int as count from (${linkRows(`rs.code in ${PENDING}`)}) links`,
      ),
    ]);
    return {
      items: rows.map((row) => ({
        id: row.id,
        kind: row.kind,
        disease: { slug: row.disease_slug, name: row.disease_name },
        recordId: row.record_id,
        recordTitle: row.record_title,
        recordSubtitle: row.subtitle ?? '',
        mappingBasis: row.mapping_basis,
        status: row.status,
        sourceUrl: row.source_url,
        reviewedBy: row.reviewed_by,
        reviewedAt: row.reviewed_at?.toISOString() ?? null,
      })),
      total: total?.count ?? 0,
      pending: waiting?.count ?? 0,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  /**
   * Records a decision in one transaction with its audit entry. The row is locked and must still be
   * in the state the reviewer saw; sending the same decision again changes nothing. The publication
   * lock is held shared, so a version being published sees the decision completely or not at all.
   */
  async reviewLink(
    kind: string,
    id: string,
    input: ReviewLinkInput,
    userId: string,
  ): Promise<void> {
    if (!(LINK_KINDS as readonly string[]).includes(kind)) throw notFound('Link');
    const table = kind === 'publication' ? 'disease_publication_link' : 'disease_study_link';
    await this.db.transaction(async (client) => {
      await client.query('select pg_advisory_xact_lock_shared($1)', [PUBLISH_LOCK_KEY]);
      // Lock the link row on its own: locked through a join, a row another reviewer has just
      // changed would drop out of the result instead of being read again.
      const locked = await client.query<{ review_status_id: string }>(
        `select review_status_id from ${table} where id = $1 for update`,
        [id],
      );
      const statusId = locked.rows[0]?.review_status_id;
      if (!statusId) throw notFound('Link');
      const current = await client.query<{ code: string }>(
        'select code from lookup_link_review_status where id = $1',
        [statusId],
      );
      const previous = current.rows[0]?.code;
      if (!previous) throw new Error('Unknown link review status');
      if (previous === input.decision) return;
      const seen = previous === 'approved' || previous === 'rejected' ? previous : 'pending';
      if (seen !== input.expected) {
        throw new ConflictException({
          message: 'This link was changed by someone else. Reload and check it again.',
          code: 'link_state_changed',
        });
      }
      await client.query(
        `update ${table} set review_status_id = (select id from lookup_link_review_status where code = $2),
                             reviewed_by = $3, reviewed_at = now()
          where id = $1`,
        [id, input.decision, userId],
      );
      await client.query(
        `insert into audit_log (actor_user_id, action, entity_table, entity_id, detail)
         values ($1, 'link.review', $2, $3, $4)`,
        [userId, table, id, JSON.stringify({ from: previous, decision: input.decision })],
      );
    });
  }
}
