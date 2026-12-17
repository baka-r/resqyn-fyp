import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  CodeLabelCount,
  DataSourceCode,
  DiseaseProfile,
  DiseaseSummary,
  PublicationSummary,
  YearCount,
} from '@resqyn/shared';
import { Database } from '../database/database.service.js';
import { PublicationsService } from './publications.service.js';
import { APPROVED, likePattern, PUBLISHED } from './sql.js';

interface DiseaseRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  in_pilot: boolean;
  synonyms: string[];
  publication_count: number;
  study_count: number;
  retrieved_at: Date | null;
}

const DISEASE_COLUMNS = `
  d.id, d.slug, d.name, d.description, d.in_pilot,
  coalesce((select array_agg(s.synonym order by length(s.synonym), s.synonym)
            from disease_synonym s where s.disease_id = d.id and s.reviewed), '{}') as synonyms,
  (select count(*)::int from disease_publication_link l
     join publication p on p.id = l.publication_id
     where l.disease_id = d.id and l.review_status_id = ${APPROVED}
       and p.record_status_id = ${PUBLISHED}) as publication_count,
  (select count(*)::int from disease_study_link l
     join study s on s.id = l.study_id
     where l.disease_id = d.id and l.review_status_id = ${APPROVED}
       and s.record_status_id = ${PUBLISHED}) as study_count,
  greatest(
    (select max(r.retrieved_at) from publication_source_record r
       join disease_publication_link l on l.publication_id = r.publication_id
       where l.disease_id = d.id and l.review_status_id = ${APPROVED}),
    (select max(r.retrieved_at) from study_source_record r
       join disease_study_link l on l.study_id = r.study_id
       where l.disease_id = d.id and l.review_status_id = ${APPROVED})
  ) as retrieved_at`;

function toSummary(row: DiseaseRow): DiseaseSummary {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    inPilot: row.in_pilot,
    synonyms: row.synonyms,
    publicationCount: row.publication_count,
    studyCount: row.study_count,
    retrievedAt: row.retrieved_at ? row.retrieved_at.toISOString() : null,
  };
}

@Injectable()
export class DiseasesService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(PublicationsService) private readonly publications: PublicationsService,
  ) {}

  /** The catalogue (PB-22): every disease, optionally filtered by name or reviewed synonym. */
  async list(q?: string): Promise<DiseaseSummary[]> {
    const params: unknown[] = [];
    let filter = '';
    if (q) {
      params.push(likePattern(q));
      filter = `where d.name ilike $1 or exists (
        select 1 from disease_synonym s where s.disease_id = d.id and s.reviewed and s.synonym ilike $1)`;
    }
    const rows = await this.db.query<DiseaseRow>(
      `select ${DISEASE_COLUMNS} from disease d ${filter} order by d.name`,
      params,
    );
    return rows.map(toSummary);
  }

  async profile(slug: string): Promise<DiseaseProfile> {
    const row = await this.db.one<DiseaseRow>(
      `select ${DISEASE_COLUMNS} from disease d where d.slug = $1`,
      [slug],
    );
    if (!row) throw new NotFoundException({ message: 'Disease not found', code: 'not_found' });
    const id = row.id;

    const [
      pubYears,
      studyYears,
      version,
      sources,
      textLevels,
      studyStatuses,
      studyPhases,
      identifiers,
    ] = await Promise.all([
      this.db.query<YearCount>(
        `select extract(year from p.published_on)::int as year, count(*)::int as count
           from disease_publication_link l join publication p on p.id = l.publication_id
           where l.disease_id = $1 and l.review_status_id = ${APPROVED}
             and p.record_status_id = ${PUBLISHED} and p.published_on is not null
           group by 1 order by 1`,
        [id],
      ),
      this.db.query<YearCount>(
        `select extract(year from s.start_on)::int as year, count(*)::int as count
           from disease_study_link l join study s on s.id = l.study_id
           where l.disease_id = $1 and l.review_status_id = ${APPROVED}
             and s.record_status_id = ${PUBLISHED} and s.start_on is not null
           group by 1 order by 1`,
        [id],
      ),
      this.db.one<{ version_label: string; published_at: Date | null }>(
        `select version_label, published_at from dataset_version
           order by published_at desc nulls last, created_at desc limit 1`,
      ),
      this.db.query<{ code: DataSourceCode; name: string; publications: number; studies: number }>(
        `select ds.code, ds.name,
             (select count(distinct r.publication_id)::int from publication_source_record r
                join disease_publication_link l on l.publication_id = r.publication_id
                join publication p on p.id = r.publication_id
                where r.data_source_id = ds.id and l.disease_id = $1
                  and l.review_status_id = ${APPROVED} and p.record_status_id = ${PUBLISHED}) as publications,
             (select count(distinct r.study_id)::int from study_source_record r
                join disease_study_link l on l.study_id = r.study_id
                join study s on s.id = r.study_id
                where r.data_source_id = ds.id and l.disease_id = $1
                  and l.review_status_id = ${APPROVED} and s.record_status_id = ${PUBLISHED}) as studies
           from data_source ds order by ds.name`,
        [id],
      ),
      this.db.query<CodeLabelCount>(
        `select tl.code, tl.label, count(*)::int as count
           from disease_publication_link l
             join publication p on p.id = l.publication_id
             join lookup_text_level tl on tl.id = p.text_level_id
           where l.disease_id = $1 and l.review_status_id = ${APPROVED} and p.record_status_id = ${PUBLISHED}
           group by tl.code, tl.label order by count desc`,
        [id],
      ),
      this.db.query<CodeLabelCount>(
        `select coalesce(st.code, 'UNKNOWN') as code, coalesce(st.label, 'Unknown') as label, count(*)::int as count
           from disease_study_link l
             join study s on s.id = l.study_id
             left join lookup_study_status st on st.id = s.status_id
           where l.disease_id = $1 and l.review_status_id = ${APPROVED} and s.record_status_id = ${PUBLISHED}
           group by 1, 2 order by count desc`,
        [id],
      ),
      this.db.query<CodeLabelCount>(
        `select coalesce(ph.code, 'UNKNOWN') as code, coalesce(ph.label, 'Not reported') as label, count(*)::int as count
           from disease_study_link l
             join study s on s.id = l.study_id
             left join lookup_study_phase ph on ph.id = s.phase_id
           where l.disease_id = $1 and l.review_status_id = ${APPROVED} and s.record_status_id = ${PUBLISHED}
           group by 1, 2 order by count desc`,
        [id],
      ),
      this.db.query<{ type: string; value: string }>(
        `select t.code as type, i.value from disease_identifier i
             join lookup_identifier_type t on t.id = i.identifier_type_id
           where i.disease_id = $1 order by t.code`,
        [id],
      ),
    ]);

    const recent = await this.publications.list({ page: 1, pageSize: 5, disease: slug });
    const recentPublications: PublicationSummary[] = recent.items;
    const usedSources = sources.filter((source) => source.publications + source.studies > 0);

    return {
      ...toSummary(row),
      description: row.description,
      sources: usedSources.map((source) => source.name),
      datasetVersion: version?.version_label ?? null,
      datasetPublishedAt: version?.published_at ? version.published_at.toISOString() : null,
      latestPublicationYear: pubYears.at(-1)?.year ?? null,
      publicationsByYear: pubYears,
      studiesByYear: studyYears,
      recentPublications,
      identifiers,
      coverage: { textLevels, sources, studyStatuses, studyPhases },
    };
  }
}
