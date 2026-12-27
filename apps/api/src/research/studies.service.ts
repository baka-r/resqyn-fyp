import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  DatePrecision,
  DetailQuery,
  EvidencePage,
  StudyDetail,
  StudyListQuery,
  StudySummary,
} from '@resqyn/shared';
import { Database } from '../database/database.service.js';
import { DatasetReader, versionRef } from './dataset.js';
import { likePattern, pagination, Where } from './sql.js';

interface StudyRow {
  id: string;
  nct_id: string;
  title: string;
  phase: string;
  phase_label: string | null;
  status: string;
  status_label: string | null;
  study_type: string;
  type_label: string | null;
  start_on: string | null;
  start_precision: DatePrecision | null;
  source_name: string;
  source_url: string | null;
}

type ListFilters = Partial<StudyListQuery> & { page: number; pageSize: number };

const COLUMNS = `s.study_id as id, s.nct_id, s.title,
  s.phase, ph.label as phase_label, s.status, st.label as status_label,
  s.study_type, ty.label as type_label,
  s.start_on::text as start_on, s.start_precision, s.source_name, s.source_url`;

const FROM = `published_study s
  left join lookup_study_phase ph on ph.code = s.phase
  left join lookup_study_status st on st.code = s.status
  left join lookup_study_type ty on ty.code = s.study_type`;

function toSummary(row: StudyRow): StudySummary {
  return {
    id: row.id,
    nctId: row.nct_id,
    title: row.title,
    // "Not applicable" (NA) is a real value; a missing phase is "Not reported". They never merge.
    phase: { code: row.phase, label: row.phase_label ?? row.phase },
    status: { code: row.status, label: row.status_label ?? row.status },
    type: { code: row.study_type, label: row.type_label ?? row.study_type },
    startOn: row.start_on,
    startPrecision: row.start_precision,
    source: row.source_name,
    sourceUrl: row.source_url,
  };
}

const unavailable = () =>
  new NotFoundException({ message: 'This study is not available', code: 'not_found' });

@Injectable()
export class StudiesService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(DatasetReader) private readonly dataset: DatasetReader,
  ) {}

  async list(query: ListFilters): Promise<EvidencePage<StudySummary>> {
    const version = await this.dataset.current(query.version);
    if (query.disease) await this.dataset.requirePilotDisease(query.disease);
    const base = { page: query.page, pageSize: query.pageSize };
    if (!version) return { ...base, items: [], total: 0, datasetVersion: null };

    const where = this.buildWhere(version.id, query);
    const { limit, offset } = pagination(query.page, query.pageSize);
    const [rows, totals] = await Promise.all([
      this.db.query<StudyRow>(
        `select ${COLUMNS} from ${FROM} ${where.sql}
          order by s.start_on desc nulls last, s.title, s.study_id limit ${limit} offset ${offset}`,
        where.params,
      ),
      this.db.one<{ count: number }>(
        `select count(*)::int as count from published_study s ${where.sql}`,
        where.params,
      ),
    ]);
    return {
      ...base,
      items: rows.map(toSummary),
      total: totals?.count ?? 0,
      datasetVersion: versionRef(version),
    };
  }

  private buildWhere(versionId: string, query: ListFilters): Where {
    const where = new Where().add((ph) => `s.dataset_version_id = ${ph}`, versionId);
    if (query.q) {
      where.add(
        (ph) => `(s.title ilike ${ph} escape '\\' or s.nct_id ilike ${ph} escape '\\')`,
        likePattern(query.q),
      );
    }
    if (query.disease) {
      where.add(
        (ph) => `exists (select 1 from published_study_link l join disease d on d.id = l.disease_id
                  where l.dataset_version_id = s.dataset_version_id
                    and l.study_id = s.study_id and d.slug = ${ph})`,
        query.disease,
      );
    }
    if (query.phase) where.add((ph) => `s.phase = ${ph}`, query.phase);
    if (query.status) where.add((ph) => `s.status = ${ph}`, query.status);
    if (query.type) where.add((ph) => `s.study_type = ${ph}`, query.type);
    if (query.yearFrom)
      where.add((ph) => `s.start_on >= make_date(${ph}::int, 1, 1)`, query.yearFrom);
    if (query.yearTo)
      where.add((ph) => `s.start_on < make_date(${ph}::int + 1, 1, 1)`, query.yearTo);
    return where;
  }

  async detail(id: string, userId: string, query: DetailQuery = {}): Promise<StudyDetail> {
    const version = await this.dataset.current(query.version);
    if (!version) throw unavailable();

    const row = await this.db.one<
      StudyRow & {
        completion_on: string | null;
        completion_precision: DatePrecision | null;
        conditions: string[];
        source_record_id: string;
        source_updated_on: string | null;
        retrieved_at: Date;
        saved: boolean;
        diseases: { slug: string; name: string }[];
      }
    >(
      `select ${COLUMNS}, s.completion_on::text as completion_on, s.completion_precision,
              s.conditions, s.source_record_id, s.source_updated_on::text as source_updated_on,
              s.retrieved_at,
              exists (select 1 from saved_study ss
                       where ss.study_id = s.study_id and ss.user_id = $3) as saved,
              coalesce((select json_agg(json_build_object('slug', d.slug, 'name', d.name) order by d.name)
                          from published_study_link l join disease d on d.id = l.disease_id
                         where l.dataset_version_id = s.dataset_version_id
                           and l.study_id = s.study_id), '[]'::json) as diseases
         from ${FROM}
        where s.dataset_version_id = $1 and s.study_id = $2`,
      [version.id, id, userId],
    );
    if (!row) throw unavailable();
    if (query.disease && !row.diseases.some((disease) => disease.slug === query.disease))
      throw unavailable();

    return {
      ...toSummary(row),
      sourceRecordId: row.source_record_id,
      datasetVersion: versionRef(version),
      completionOn: row.completion_on,
      completionPrecision: row.completion_precision,
      lastUpdatedOn: row.source_updated_on,
      retrievedAt: row.retrieved_at.toISOString(),
      conditions: row.conditions,
      diseases: row.diseases,
      saved: row.saved,
    };
  }
}
