import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  matchSearchTerm,
  type CodeLabelCount,
  type DataSourceCode,
  type DiseaseCoverage,
  type DiseaseProfile,
  type DiseaseSummary,
  type MissingFieldCount,
  type YearCount,
} from '@resqyn/shared';
import { Database } from '../database/database.service.js';
import { DatasetReader, versionRef } from './dataset.js';
import { PublicationsService } from './publications.service.js';
import { StudiesService } from './studies.service.js';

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

// $1 is the current dataset version id (null while nothing is published: all counts are then 0).
const DISEASE_COLUMNS = `
  d.id, d.slug, d.name, d.description, d.in_pilot,
  coalesce((select array_agg(s.synonym order by length(s.synonym), s.synonym)
            from disease_synonym s where s.disease_id = d.id and s.reviewed), '{}') as synonyms,
  (select count(*)::int from published_publication_link l
     where l.dataset_version_id = $1 and l.disease_id = d.id) as publication_count,
  (select count(*)::int from published_study_link l
     where l.dataset_version_id = $1 and l.disease_id = d.id) as study_count,
  greatest(
    (select max(p.retrieved_at) from published_publication_link l
       join published_publication p using (dataset_version_id, publication_id)
       where l.dataset_version_id = $1 and l.disease_id = d.id),
    (select max(s.retrieved_at) from published_study_link l
       join published_study s using (dataset_version_id, study_id)
       where l.dataset_version_id = $1 and l.disease_id = d.id)
  ) as retrieved_at`;

// The publications and studies of disease $2 in dataset version $1.
const PUBLICATIONS_OF = `published_publication_link l
  join published_publication p using (dataset_version_id, publication_id)
  where l.dataset_version_id = $1 and l.disease_id = $2`;
const STUDIES_OF = `published_study_link l
  join published_study s using (dataset_version_id, study_id)
  where l.dataset_version_id = $1 and l.disease_id = $2`;

function toSummary(row: DiseaseRow, matchedTerm: string | null = null): DiseaseSummary {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    inPilot: row.in_pilot,
    synonyms: row.synonyms,
    publicationCount: row.publication_count,
    studyCount: row.study_count,
    retrievedAt: row.retrieved_at ? row.retrieved_at.toISOString() : null,
    matchedTerm,
  };
}

/** Fields counted as missing, per record type. Nothing is filled in for them. */
const PUBLICATION_GAPS: Array<[string, string, MissingFieldCount['kind'], string]> = [
  ['abstract', 'Abstract unavailable', 'unavailable', 'p.abstract is null'],
  ['journal', 'Journal not reported', 'not_reported', 'p.journal is null'],
  ['published_on', 'Publication date not reported', 'not_reported', 'p.published_on is null'],
  ['doi', 'DOI not reported', 'not_reported', `not p.identifiers @> '[{"type":"doi"}]'`],
  ['pmid', 'PMID not reported', 'not_reported', `not p.identifiers @> '[{"type":"pmid"}]'`],
];
const STUDY_GAPS: Array<[string, string, MissingFieldCount['kind'], string]> = [
  ['phase_na', 'Phase not applicable', 'not_applicable', `s.phase = 'NA'`],
  ['phase', 'Phase not reported', 'not_reported', `s.phase = 'UNKNOWN'`],
  ['status', 'Status not reported', 'not_reported', `s.status = 'UNKNOWN'`],
  ['start_on', 'Start date not reported', 'not_reported', 's.start_on is null'],
  ['completion_on', 'Completion date not reported', 'not_reported', 's.completion_on is null'],
];

@Injectable()
export class DiseasesService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(DatasetReader) private readonly dataset: DatasetReader,
    @Inject(PublicationsService) private readonly publications: PublicationsService,
    @Inject(StudiesService) private readonly studies: StudiesService,
  ) {}

  /**
   * The catalogue (PB-22) and the search (PB-23): every word typed must start a word of the disease
   * name or of one reviewed synonym. An empty result means "not in the pilot".
   */
  async list(q?: string): Promise<DiseaseSummary[]> {
    const version = await this.dataset.current();
    const rows = await this.db.query<DiseaseRow>(
      `select ${DISEASE_COLUMNS} from disease d order by d.name`,
      [version?.id ?? null],
    );
    if (!q) return rows.map((row) => toSummary(row));
    return rows.flatMap((row) => {
      const matched = matchSearchTerm(q, [row.name, ...row.synonyms]);
      return matched ? [toSummary(row, matched)] : [];
    });
  }

  private async find(slug: string, versionId: string | null): Promise<DiseaseRow | null> {
    return this.db.one<DiseaseRow>(`select ${DISEASE_COLUMNS} from disease d where d.slug = $2`, [
      versionId,
      slug,
    ]);
  }

  async profile(slug: string, requestedVersion?: string): Promise<DiseaseProfile> {
    const version = await this.dataset.current(requestedVersion);
    const row = await this.find(slug, version?.id ?? null);
    if (!row) {
      throw new NotFoundException({
        message: 'This disease is not in the pilot',
        code: 'not_in_pilot',
      });
    }
    const params = [version?.id ?? null, row.id];

    const [pubYears, studyYears, sources, textLevels, studyStatuses, studyPhases, identifiers] =
      await Promise.all([
        this.db.query<YearCount>(
          `select extract(year from p.published_on)::int as year, count(*)::int as count
             from ${PUBLICATIONS_OF} and p.published_on is not null group by 1 order by 1`,
          params,
        ),
        this.db.query<YearCount>(
          `select extract(year from s.start_on)::int as year, count(*)::int as count
             from ${STUDIES_OF} and s.start_on is not null group by 1 order by 1`,
          params,
        ),
        this.db.query<{
          code: DataSourceCode;
          name: string;
          publications: number;
          studies: number;
        }>(
          `select ds.code, ds.name,
                  (select count(*)::int from ${PUBLICATIONS_OF} and p.source_code = ds.code) as publications,
                  (select count(*)::int from ${STUDIES_OF} and s.source_code = ds.code) as studies
             from data_source ds order by ds.name`,
          params,
        ),
        this.db.query<CodeLabelCount>(
          `select tl.code, tl.label, count(*)::int as count
             from published_publication_link l
               join published_publication p using (dataset_version_id, publication_id)
               join lookup_text_level tl on tl.code = p.text_level
            where l.dataset_version_id = $1 and l.disease_id = $2
            group by 1, 2 order by count desc`,
          params,
        ),
        this.db.query<CodeLabelCount>(
          `select s.status as code, coalesce(st.label, s.status) as label, count(*)::int as count
             from published_study_link l
               join published_study s using (dataset_version_id, study_id)
               left join lookup_study_status st on st.code = s.status
            where l.dataset_version_id = $1 and l.disease_id = $2
            group by 1, 2 order by count desc`,
          params,
        ),
        this.db.query<CodeLabelCount>(
          `select s.phase as code, coalesce(ph.label, s.phase) as label, count(*)::int as count
             from published_study_link l
               join published_study s using (dataset_version_id, study_id)
               left join lookup_study_phase ph on ph.code = s.phase
            where l.dataset_version_id = $1 and l.disease_id = $2
            group by 1, 2 order by count desc`,
          params,
        ),
        this.db.query<{ type: string; value: string }>(
          `select t.code as type, i.value from disease_identifier i
             join lookup_identifier_type t on t.id = i.identifier_type_id
            where i.disease_id = $1 order by t.code`,
          [row.id],
        ),
      ]);

    const recent = { page: 1, pageSize: 5, disease: slug };
    const [recentPublications, recentStudies] = row.in_pilot
      ? await Promise.all([this.publications.list(recent), this.studies.list(recent)])
      : [{ items: [] }, { items: [] }];

    return {
      ...toSummary(row),
      description: row.description,
      sources: sources
        .filter((source) => source.publications + source.studies > 0)
        .map((source) => source.name),
      datasetVersion: version?.label ?? null,
      datasetPublishedAt: version?.publishedAt ?? null,
      latestPublicationYear: pubYears.at(-1)?.year ?? null,
      publicationsByYear: pubYears,
      studiesByYear: studyYears,
      recentPublications: recentPublications.items,
      recentStudies: recentStudies.items,
      identifiers,
      coverage: { textLevels, sources, studyStatuses, studyPhases },
    };
  }

  /**
   * What the pilot holds about a disease (PB-26). "Not in the pilot", "nothing published yet" and
   * "no published linked evidence" are different answers; a failed request is none of them.
   */
  async coverage(slug: string, requestedVersion?: string): Promise<DiseaseCoverage> {
    const version = await this.dataset.current(requestedVersion);
    const row = await this.find(slug, version?.id ?? null);
    const empty = { totals: { publications: 0, studies: 0 }, sources: [], missing: [] };
    const disease = row ? { slug: row.slug, name: row.name } : null;
    const ref = version ? versionRef(version) : null;
    if (!row?.in_pilot) {
      return { outcome: 'not_in_pilot', disease, datasetVersion: ref, ...empty };
    }
    if (!version) {
      return { outcome: 'dataset_unavailable', disease, datasetVersion: null, ...empty };
    }

    const params = [version.id, row.id];
    const gaps = (list: typeof PUBLICATION_GAPS): string =>
      list.map(([key, , , test]) => `count(*) filter (where ${test})::int as "${key}"`).join(', ');
    const [sources, publicationGaps, studyGaps] = await Promise.all([
      this.db.query<{
        code: DataSourceCode;
        name: string;
        publications: number;
        studies: number;
        retrieved_from: Date | null;
        retrieved_to: Date | null;
        source_updated_to: string | null;
      }>(
        `select ds.code, ds.name,
                count(*) filter (where e.kind = 'publication')::int as publications,
                count(*) filter (where e.kind = 'study')::int as studies,
                min(e.retrieved_at) as retrieved_from, max(e.retrieved_at) as retrieved_to,
                max(e.source_updated_on)::text as source_updated_to
           from (select 'publication' as kind, p.source_code, p.retrieved_at, p.source_updated_on
                   from ${PUBLICATIONS_OF}
                 union all
                 select 'study', s.source_code, s.retrieved_at, s.source_updated_on
                   from ${STUDIES_OF}) e
           join data_source ds on ds.code = e.source_code
          group by ds.code, ds.name order by ds.name`,
        params,
      ),
      this.db.one<Record<string, number>>(
        `select ${gaps(PUBLICATION_GAPS)} from ${PUBLICATIONS_OF}`,
        params,
      ),
      this.db.one<Record<string, number>>(`select ${gaps(STUDY_GAPS)} from ${STUDIES_OF}`, params),
    ]);

    const missingOf = (
      list: typeof PUBLICATION_GAPS,
      counts: Record<string, number> | null,
      recordType: MissingFieldCount['recordType'],
    ): MissingFieldCount[] =>
      list.flatMap(([key, label, kind]) => {
        const count = counts?.[key] ?? 0;
        return count > 0 ? [{ key, label, recordType, kind, count }] : [];
      });

    const totals = { publications: row.publication_count, studies: row.study_count };
    return {
      outcome: totals.publications + totals.studies > 0 ? 'available' : 'no_evidence',
      disease,
      datasetVersion: versionRef(version),
      totals,
      sources: sources.map((source) => ({
        code: source.code,
        name: source.name,
        publications: source.publications,
        studies: source.studies,
        retrievedFrom: source.retrieved_from?.toISOString() ?? null,
        retrievedTo: source.retrieved_to?.toISOString() ?? null,
        sourceUpdatedTo: source.source_updated_to,
      })),
      missing: [
        ...missingOf(PUBLICATION_GAPS, publicationGaps, 'publication'),
        ...missingOf(STUDY_GAPS, studyGaps, 'study'),
      ],
    };
  }
}
