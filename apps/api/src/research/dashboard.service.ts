import { Inject, Injectable } from '@nestjs/common';
import type { CodeLabelCount, DashboardSummary, YearCount } from '@resqyn/shared';
import { Database } from '../database/database.service.js';
import { DatasetReader } from './dataset.js';

/** Counts that describe dataset activity, never treatment effectiveness. */
@Injectable()
export class DashboardService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(DatasetReader) private readonly dataset: DatasetReader,
  ) {}

  async summary(): Promise<DashboardSummary> {
    const version = await this.dataset.current();
    const params = [version?.id ?? null];
    const [totals, pubYears, studyYears, statuses] = await Promise.all([
      this.db.one<{ publications: number; studies: number; latest_year: number | null }>(
        `select (select count(*)::int from published_publication where dataset_version_id = $1) as publications,
                (select count(*)::int from published_study where dataset_version_id = $1) as studies,
                (select max(extract(year from published_on))::int from published_publication
                   where dataset_version_id = $1) as latest_year`,
        params,
      ),
      this.db.query<YearCount>(
        `select extract(year from published_on)::int as year, count(*)::int as count
           from published_publication where dataset_version_id = $1 and published_on is not null
          group by 1 order by 1`,
        params,
      ),
      this.db.query<YearCount>(
        `select extract(year from start_on)::int as year, count(*)::int as count
           from published_study where dataset_version_id = $1 and start_on is not null
          group by 1 order by 1`,
        params,
      ),
      this.db.query<CodeLabelCount>(
        `select s.status as code, coalesce(st.label, s.status) as label, count(*)::int as count
           from published_study s left join lookup_study_status st on st.code = s.status
          where s.dataset_version_id = $1 group by 1, 2 order by count desc`,
        params,
      ),
    ]);
    const recent = (years: YearCount[]) => years.slice(-8);
    return {
      publications: totals?.publications ?? 0,
      studies: totals?.studies ?? 0,
      latestPublicationYear: totals?.latest_year ?? null,
      datasetVersion: version?.label ?? null,
      datasetPublishedAt: version?.publishedAt ?? null,
      publicationsByYear: recent(pubYears),
      studyStatuses: statuses,
      publicationTrend: recent(pubYears).map((point) => point.count),
      studyTrend: recent(studyYears).map((point) => point.count),
    };
  }
}
