import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  DataSourceCode,
  DatePrecision,
  DetailQuery,
  EvidencePage,
  PublicationDetail,
  PublicationListQuery,
  PublicationSummary,
  TextLevel,
} from '@resqyn/shared';
import { Database } from '../database/database.service.js';
import { DatasetReader, versionRef } from './dataset.js';
import {
  likePattern,
  missingPublicationIdentifiers,
  pagination,
  publicationIdentifier,
  Where,
} from './sql.js';

interface ListRow {
  id: string;
  title: string;
  year: number | null;
  text_level: TextLevel;
  source_code: DataSourceCode;
  source_name: string;
  source_url: string | null;
  identifiers: Array<{ type: string; value: string }>;
}

type ListFilters = Partial<PublicationListQuery> & { page: number; pageSize: number };

const COLUMNS = `p.publication_id as id, p.title, extract(year from p.published_on)::int as year,
  p.text_level, p.source_code, p.source_name, p.source_url, p.identifiers`;

function toSummary(row: ListRow): PublicationSummary {
  const first = row.identifiers[0];
  return {
    id: row.id,
    title: row.title,
    year: row.year,
    identifier: first ? publicationIdentifier(first.type, first.value) : null,
    source: row.source_name,
    sourceCode: row.source_code,
    textLevel: row.text_level,
    sourceUrl: row.source_url,
  };
}

const unavailable = () =>
  new NotFoundException({ message: 'This publication is not available', code: 'not_found' });

@Injectable()
export class PublicationsService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(DatasetReader) private readonly dataset: DatasetReader,
  ) {}

  async list(query: ListFilters): Promise<EvidencePage<PublicationSummary>> {
    const version = await this.dataset.current(query.version);
    if (query.disease) await this.dataset.requirePilotDisease(query.disease);
    const base = { page: query.page, pageSize: query.pageSize };
    if (!version) return { ...base, items: [], total: 0, datasetVersion: null };

    const where = this.buildWhere(version.id, query);
    const { limit, offset } = pagination(query.page, query.pageSize);
    const [rows, totals] = await Promise.all([
      this.db.query<ListRow>(
        `select ${COLUMNS} from published_publication p ${where.sql}
          order by p.published_on desc nulls last, p.title, p.publication_id
          limit ${limit} offset ${offset}`,
        where.params,
      ),
      this.db.one<{ count: number }>(
        `select count(*)::int as count from published_publication p ${where.sql}`,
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
    const where = new Where().add((ph) => `p.dataset_version_id = ${ph}`, versionId);
    if (query.q) {
      where.add(
        (ph) => `(p.title ilike ${ph} escape '\\' or exists (
           select 1 from jsonb_array_elements(p.identifiers) i where i->>'value' ilike ${ph} escape '\\'))`,
        likePattern(query.q),
      );
    }
    if (query.disease) {
      where.add(
        (
          ph,
        ) => `exists (select 1 from published_publication_link l join disease d on d.id = l.disease_id
                  where l.dataset_version_id = p.dataset_version_id
                    and l.publication_id = p.publication_id and d.slug = ${ph})`,
        query.disease,
      );
    }
    if (query.yearFrom)
      where.add((ph) => `p.published_on >= make_date(${ph}::int, 1, 1)`, query.yearFrom);
    if (query.yearTo)
      where.add((ph) => `p.published_on < make_date(${ph}::int + 1, 1, 1)`, query.yearTo);
    if (query.textLevel) where.add((ph) => `p.text_level = ${ph}`, query.textLevel);
    if (query.source) where.add((ph) => `p.source_code = ${ph}`, query.source);
    return where;
  }

  /**
   * A record of the current version. With a disease in the query the record must be linked to it,
   * so a detail page never shows evidence of another disease in that context.
   */
  async detail(id: string, userId: string, query: DetailQuery = {}): Promise<PublicationDetail> {
    const version = await this.dataset.current(query.version);
    if (!version) throw unavailable();

    const row = await this.db.one<
      ListRow & {
        published_on: string | null;
        date_precision: DatePrecision | null;
        journal: string | null;
        abstract: string | null;
        authors: string[];
        source_record_id: string;
        retrieved_at: Date;
        saved: boolean;
        diseases: { slug: string; name: string }[];
      }
    >(
      `select ${COLUMNS}, p.published_on::text as published_on, p.date_precision, p.journal,
              p.abstract, p.authors, p.source_record_id, p.retrieved_at,
              exists (select 1 from saved_publication sp
                       where sp.publication_id = p.publication_id and sp.user_id = $3) as saved,
              coalesce((select json_agg(json_build_object('slug', d.slug, 'name', d.name) order by d.name)
                          from published_publication_link l join disease d on d.id = l.disease_id
                         where l.dataset_version_id = p.dataset_version_id
                           and l.publication_id = p.publication_id), '[]'::json) as diseases
         from published_publication p
        where p.dataset_version_id = $1 and p.publication_id = $2`,
      [version.id, id, userId],
    );
    if (!row) throw unavailable();
    if (query.disease && !row.diseases.some((disease) => disease.slug === query.disease))
      throw unavailable();

    const identifiers = row.identifiers.map((item) => publicationIdentifier(item.type, item.value));
    return {
      ...toSummary(row),
      authors: row.authors,
      journal: row.journal,
      publishedOn: row.published_on,
      datePrecision: row.date_precision,
      retrievedAt: row.retrieved_at.toISOString(),
      identifiers,
      missingIdentifiers: missingPublicationIdentifiers(identifiers).map((item) => item.label),
      sourceRecordId: row.source_record_id,
      datasetVersion: versionRef(version),
      abstract: row.abstract,
      diseases: row.diseases,
      saved: row.saved,
    };
  }
}
