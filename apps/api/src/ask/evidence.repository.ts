/** Parameterised reads of the current published dataset for database replies. */
import { Inject, Injectable } from '@nestjs/common';
import type { AskRecord, AskStats, CodeLabelCount } from '@resqyn/shared';
import { Database } from '../database/database.service.js';
import { publicationIdentifier, Where } from '../research/sql.js';
import type { DiseaseTerms, ListFilter } from './router.js';

export interface PilotDisease extends DiseaseTerms {
  id: string;
  description: string | null;
}

export interface Found {
  records: AskRecord[];
  total: number;
}

interface PublicationRow {
  id: string;
  title: string;
  journal: string | null;
  year: number | null;
  source_name: string;
  source_url: string | null;
  identifiers: Array<{ type: string; value: string }>;
  total: number;
}

interface StudyRow {
  id: string;
  nct_id: string;
  title: string;
  phase: string;
  status: string;
  year: number | null;
  source_name: string;
  source_url: string | null;
  total: number;
}

const PUBLICATION_COLUMNS = `p.publication_id as id, p.title, p.journal,
  extract(year from p.published_on)::int as year, p.source_name, p.source_url, p.identifiers`;
const STUDY_COLUMNS = `s.study_id as id, s.nct_id, s.title,
  coalesce(ph.label, s.phase) as phase, coalesce(st.label, s.status) as status,
  extract(year from s.start_on)::int as year, s.source_name, s.source_url`;
const STUDY_LABELS = `left join lookup_study_phase ph on ph.code = s.phase
  left join lookup_study_status st on st.code = s.status`;

function toPublication(row: PublicationRow, ref: number): AskRecord {
  const first = row.identifiers[0];
  const identifier = first ? publicationIdentifier(first.type, first.value) : null;
  return {
    ref,
    type: 'publication',
    id: row.id,
    title: row.title,
    details: [
      row.journal ?? 'Journal not reported',
      row.year ? String(row.year) : 'Date not reported',
    ],
    identifier: identifier ? `${identifier.label} ${identifier.value}` : null,
    source: row.source_name,
    sourceUrl: row.source_url,
  };
}

function toStudy(row: StudyRow, ref: number): AskRecord {
  return {
    ref,
    type: 'study',
    id: row.id,
    title: row.title,
    // "Not applicable" is a real phase value; a missing one is "Not reported" (from the lookup).
    details: [
      `Phase: ${row.phase}`,
      row.status,
      row.year ? `Started ${row.year}` : 'Start date not reported',
    ],
    identifier: row.nct_id,
    source: row.source_name,
    sourceUrl: row.source_url,
  };
}

@Injectable()
export class AskEvidence {
  constructor(@Inject(Database) private readonly db: Database) {}

  catalogue(): Promise<PilotDisease[]> {
    return this.db.query<PilotDisease>(
      `select d.id, d.slug, d.name, d.description,
              array[d.name] || coalesce((select array_agg(s.synonym order by s.synonym)
                 from disease_synonym s where s.disease_id = d.id and s.reviewed), '{}') as terms
         from disease d where d.in_pilot order by d.name`,
    );
  }

  async stats(versionId: string, diseaseId: string): Promise<AskStats> {
    const row = await this.db.one<AskStats>(
      `select (select count(*)::int from published_publication_link
                 where dataset_version_id = $1 and disease_id = $2) as publications,
              (select count(*)::int from published_study_link
                 where dataset_version_id = $1 and disease_id = $2) as studies,
              (select count(*)::int from published_study_link l
                 join published_study s using (dataset_version_id, study_id)
                where l.dataset_version_id = $1 and l.disease_id = $2
                  and s.status = 'RECRUITING') as recruiting,
              (select max(extract(year from p.published_on))::int from published_publication_link l
                 join published_publication p using (dataset_version_id, publication_id)
                where l.dataset_version_id = $1 and l.disease_id = $2) as "latestPublicationYear"`,
      [versionId, diseaseId],
    );
    return row!;
  }

  studyStatuses(versionId: string, diseaseId: string): Promise<CodeLabelCount[]> {
    return this.db.query<CodeLabelCount>(
      `select s.status as code, coalesce(st.label, s.status) as label, count(*)::int as count
         from published_study_link l
         join published_study s using (dataset_version_id, study_id)
         left join lookup_study_status st on st.code = s.status
        where l.dataset_version_id = $1 and l.disease_id = $2
        group by 1, 2 order by count desc, label`,
      [versionId, diseaseId],
    );
  }

  publicationYears(versionId: string, diseaseId: string): Promise<CodeLabelCount[]> {
    return this.db.query<CodeLabelCount>(
      `select code, code as label, count from (
         select extract(year from p.published_on)::int::text as code, count(*)::int as count
           from published_publication_link l
           join published_publication p using (dataset_version_id, publication_id)
          where l.dataset_version_id = $1 and l.disease_id = $2 and p.published_on is not null
          group by 1 order by 1 desc limit 8) years
        order by code`,
      [versionId, diseaseId],
    );
  }

  async publications(
    versionId: string,
    diseaseId: string,
    filter: ListFilter,
    limit: number,
  ): Promise<Found> {
    const where = new Where()
      .add((ph) => `l.dataset_version_id = ${ph}`, versionId)
      .add((ph) => `l.disease_id = ${ph}`, diseaseId);
    if (filter.topic.length > 0) {
      where.add(
        (ph) => `to_tsvector('english', p.title || ' ' || coalesce(p.abstract, ''))
                   @@ plainto_tsquery('english', ${ph})`,
        filter.topic.join(' '),
      );
    }
    if (filter.yearFrom)
      where.add((ph) => `p.published_on >= make_date(${ph}::int, 1, 1)`, filter.yearFrom);
    if (filter.yearTo)
      where.add((ph) => `p.published_on < make_date(${ph}::int + 1, 1, 1)`, filter.yearTo);

    const rows = await this.db.query<PublicationRow>(
      `select ${PUBLICATION_COLUMNS}, count(*) over ()::int as total
         from published_publication_link l
         join published_publication p using (dataset_version_id, publication_id)
         ${where.sql}
        order by p.published_on desc nulls last, p.title, p.publication_id
        limit ${limit}`,
      where.params,
    );
    return {
      records: rows.map((row, index) => toPublication(row, index + 1)),
      total: rows[0]?.total ?? 0,
    };
  }

  async studies(
    versionId: string,
    diseaseId: string,
    filter: ListFilter,
    limit: number,
  ): Promise<Found> {
    const where = new Where()
      .add((ph) => `l.dataset_version_id = ${ph}`, versionId)
      .add((ph) => `l.disease_id = ${ph}`, diseaseId);
    if (filter.topic.length > 0) {
      where.add(
        (ph) => `to_tsvector('english', s.title) @@ plainto_tsquery('english', ${ph})`,
        filter.topic.join(' '),
      );
    }
    if (filter.status) where.add((ph) => `s.status = ${ph}`, filter.status);
    if (filter.phase) where.add((ph) => `s.phase = ${ph}`, filter.phase);
    if (filter.type) where.add((ph) => `s.study_type = ${ph}`, filter.type);
    if (filter.yearFrom)
      where.add((ph) => `s.start_on >= make_date(${ph}::int, 1, 1)`, filter.yearFrom);
    if (filter.yearTo)
      where.add((ph) => `s.start_on < make_date(${ph}::int + 1, 1, 1)`, filter.yearTo);

    const rows = await this.db.query<StudyRow>(
      `select ${STUDY_COLUMNS}, count(*) over ()::int as total
         from published_study_link l
         join published_study s using (dataset_version_id, study_id)
         ${STUDY_LABELS}
         ${where.sql}
        order by s.start_on desc nulls last, s.title, s.study_id
        limit ${limit}`,
      where.params,
    );
    return {
      records: rows.map((row, index) => toStudy(row, index + 1)),
      total: rows[0]?.total ?? 0,
    };
  }

  /** The records an answer cites, with the numbers it cites them by. */
  async byIds(
    versionId: string,
    wanted: Array<{ ref: number; type: 'publication' | 'study'; id: string }>,
  ): Promise<AskRecord[]> {
    const ids = (type: string) =>
      wanted.filter((item) => item.type === type).map((item) => item.id);
    const [publications, studies] = await Promise.all([
      this.db.query<PublicationRow>(
        `select ${PUBLICATION_COLUMNS} from published_publication p
          where p.dataset_version_id = $1 and p.publication_id = any($2::uuid[])`,
        [versionId, ids('publication')],
      ),
      this.db.query<StudyRow>(
        `select ${STUDY_COLUMNS} from published_study s ${STUDY_LABELS}
          where s.dataset_version_id = $1 and s.study_id = any($2::uuid[])`,
        [versionId, ids('study')],
      ),
    ]);
    return wanted.flatMap((item) => {
      if (item.type === 'publication') {
        const row = publications.find((candidate) => candidate.id === item.id);
        return row ? [toPublication(row, item.ref)] : [];
      }
      const row = studies.find((candidate) => candidate.id === item.id);
      return row ? [toStudy(row, item.ref)] : [];
    });
  }
}
