import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  CodeLabel,
  DatePrecision,
  Page,
  StudyDetail,
  StudyListQuery,
  StudySummary,
} from '@resqyn/shared';
import { Database } from '../database/database.service.js';
import { APPROVED, likePattern, pagination, PUBLISHED, Where } from './sql.js';

interface StudyRow {
  id: string;
  nct_id: string | null;
  title: string;
  phase_code: string | null;
  phase_label: string | null;
  status_code: string | null;
  status_label: string | null;
  type_code: string | null;
  type_label: string | null;
  start_on: string | null;
  start_precision: DatePrecision | null;
}

type ListFilters = Partial<Pick<StudyListQuery, 'q' | 'disease' | 'phase' | 'status' | 'type'>> & {
  page: number;
  pageSize: number;
};

// "Not applicable" (NA) is a real value; a missing phase is "Not reported". They never merge.
const NOT_REPORTED: CodeLabel = { code: 'UNKNOWN', label: 'Not reported' };

function codeLabel(code: string | null, label: string | null, fallback: CodeLabel): CodeLabel {
  return code && label ? { code, label } : fallback;
}

function toSummary(row: StudyRow): StudySummary {
  return {
    id: row.id,
    nctId: row.nct_id ?? '',
    title: row.title,
    phase: codeLabel(row.phase_code, row.phase_label, NOT_REPORTED),
    status: codeLabel(row.status_code, row.status_label, { code: 'UNKNOWN', label: 'Unknown' }),
    type: codeLabel(row.type_code, row.type_label, NOT_REPORTED),
    startOn: row.start_on,
    startPrecision: row.start_precision,
  };
}

const STUDY_SELECT = `
  select s.id, nct.value as nct_id, s.title,
         ph.code as phase_code, ph.label as phase_label,
         st.code as status_code, st.label as status_label,
         ty.code as type_code, ty.label as type_label,
         s.start_on::text as start_on, sp.code as start_precision
  from study s
  left join lateral (
    select i.value from study_identifier i join lookup_identifier_type t on t.id = i.identifier_type_id
    where i.study_id = s.id and t.code = 'nct' limit 1) nct on true
  left join lookup_study_phase ph on ph.id = s.phase_id
  left join lookup_study_status st on st.id = s.status_id
  left join lookup_study_type ty on ty.id = s.study_type_id
  left join lookup_date_precision sp on sp.id = s.start_date_precision_id`;

@Injectable()
export class StudiesService {
  constructor(@Inject(Database) private readonly db: Database) {}

  async list(query: ListFilters): Promise<Page<StudySummary>> {
    const where = new Where().addRaw(`s.record_status_id = ${PUBLISHED}`);
    if (query.q) {
      where.add(
        (ph) => `(s.title ilike ${ph} escape '\\' or exists (
           select 1 from study_identifier i where i.study_id = s.id and i.value ilike ${ph} escape '\\'))`,
        likePattern(query.q),
      );
    }
    if (query.disease) {
      where.add(
        (ph) => `exists (select 1 from disease_study_link l join disease d on d.id = l.disease_id
                         where l.study_id = s.id and d.slug = ${ph} and l.review_status_id = ${APPROVED})`,
        query.disease,
      );
    }
    if (query.phase) {
      // A missing phase is stored as null or UNKNOWN: both mean "not reported".
      where.add((ph) => `coalesce(ph.code, 'UNKNOWN') = ${ph}`, query.phase);
    }
    if (query.status) where.add((ph) => `coalesce(st.code, 'UNKNOWN') = ${ph}`, query.status);
    if (query.type) where.add((ph) => `coalesce(ty.code, 'UNKNOWN') = ${ph}`, query.type);

    const { limit, offset } = pagination(query.page, query.pageSize);
    const rows = await this.db.query<StudyRow>(
      `${STUDY_SELECT} ${where.sql} order by s.start_on desc nulls last, s.title limit ${limit} offset ${offset}`,
      where.params,
    );
    const [{ count } = { count: 0 }] = await this.db.query<{ count: number }>(
      `select count(*)::int as count from study s
         left join lookup_study_phase ph on ph.id = s.phase_id
         left join lookup_study_status st on st.id = s.status_id
         left join lookup_study_type ty on ty.id = s.study_type_id ${where.sql}`,
      where.params,
    );
    return { items: rows.map(toSummary), total: count, page: query.page, pageSize: query.pageSize };
  }

  async detail(id: string, userId: string): Promise<StudyDetail> {
    if (!/^[0-9a-f-]{36}$/i.test(id))
      throw new NotFoundException({ message: 'Study not found', code: 'not_found' });
    const [row] = await this.db.query<
      StudyRow & {
        completion_on: string | null;
        completion_precision: DatePrecision | null;
        last_updated_on: string | null;
        retrieved_at: Date | null;
        source_url: string | null;
        source_name: string | null;
        saved: boolean;
      }
    >(
      `select q.*, s.completion_on::text as completion_on, cp.code as completion_precision,
              s.source_url, src.name as source_name, src.retrieved_at,
              src.source_updated_on::text as last_updated_on,
              exists (select 1 from saved_study ss where ss.study_id = s.id and ss.user_id = $2) as saved
       from (${STUDY_SELECT} where s.id = $1 and s.record_status_id = ${PUBLISHED}) q
       join study s on s.id = q.id
       left join lookup_date_precision cp on cp.id = s.completion_date_precision_id
       left join lateral (
         select ds.name, r.retrieved_at, r.source_updated_on from study_source_record r
           join data_source ds on ds.id = r.data_source_id
         where r.study_id = s.id order by r.retrieved_at desc limit 1) src on true`,
      [id, userId],
    );
    if (!row) throw new NotFoundException({ message: 'Study not found', code: 'not_found' });

    const [conditions, diseases] = await Promise.all([
      this.db.query<{ condition_text: string }>(
        `select condition_text from study_condition where study_id = $1 order by condition_text`,
        [id],
      ),
      this.db.query<{ slug: string; name: string }>(
        `select d.slug, d.name from disease_study_link l join disease d on d.id = l.disease_id
         where l.study_id = $1 and l.review_status_id = ${APPROVED} order by d.name`,
        [id],
      ),
    ]);
    return {
      ...toSummary(row),
      source: row.source_name ?? 'ClinicalTrials.gov',
      completionOn: row.completion_on,
      completionPrecision: row.completion_precision,
      lastUpdatedOn: row.last_updated_on,
      retrievedAt: row.retrieved_at ? row.retrieved_at.toISOString() : null,
      sourceUrl: row.source_url,
      conditions: conditions.map((item) => item.condition_text),
      diseases,
      saved: row.saved,
    };
  }
}
