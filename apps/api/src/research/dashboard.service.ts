import { Inject, Injectable } from '@nestjs/common';
import type { CodeLabelCount, DashboardSummary, YearCount } from '@resqyn/shared';
import { Database } from '../database/database.service.js';
import { PUBLISHED } from './sql.js';

/** Counts that describe dataset activity, never treatment effectiveness. */
@Injectable()
export class DashboardService {
  constructor(@Inject(Database) private readonly db: Database) {}

  async summary(): Promise<DashboardSummary> {
    const [totals, pubYears, studyYears, statuses, version] = await Promise.all([
      this.db.one<{ publications: number; studies: number; latest_year: number | null }>(
        `select (select count(*)::int from publication where record_status_id = ${PUBLISHED}) as publications,
                (select count(*)::int from study where record_status_id = ${PUBLISHED}) as studies,
                (select max(extract(year from published_on))::int from publication
                   where record_status_id = ${PUBLISHED}) as latest_year`,
      ),
      this.db.query<YearCount>(
        `select extract(year from published_on)::int as year, count(*)::int as count
         from publication where record_status_id = ${PUBLISHED} and published_on is not null
         group by 1 order by 1`,
      ),
      this.db.query<YearCount>(
        `select extract(year from start_on)::int as year, count(*)::int as count
         from study where record_status_id = ${PUBLISHED} and start_on is not null
         group by 1 order by 1`,
      ),
      this.db.query<CodeLabelCount>(
        `select coalesce(st.code, 'UNKNOWN') as code, coalesce(st.label, 'Unknown') as label, count(*)::int as count
         from study s left join lookup_study_status st on st.id = s.status_id
         where s.record_status_id = ${PUBLISHED}
         group by 1, 2 order by count desc`,
      ),
      this.db.one<{ version_label: string; published_at: Date | null }>(
        `select version_label, published_at from dataset_version
         order by published_at desc nulls last, created_at desc limit 1`,
      ),
    ]);
    const recent = (years: YearCount[]) => years.slice(-8);
    return {
      publications: totals?.publications ?? 0,
      studies: totals?.studies ?? 0,
      latestPublicationYear: totals?.latest_year ?? null,
      datasetVersion: version?.version_label ?? null,
      datasetPublishedAt: version?.published_at ? version.published_at.toISOString() : null,
      publicationsByYear: recent(pubYears),
      studyStatuses: statuses,
      publicationTrend: recent(pubYears).map((point) => point.count),
      studyTrend: recent(studyYears).map((point) => point.count),
    };
  }
}
