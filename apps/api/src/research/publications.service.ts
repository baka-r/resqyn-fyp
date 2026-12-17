import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  DataSourceCode,
  DatePrecision,
  Page,
  PublicationDetail,
  PublicationListQuery,
  PublicationSummary,
  TextLevel,
} from '@resqyn/shared';
import { Database } from '../database/database.service.js';
import {
  APPROVED,
  IDENTIFIER_ORDER,
  likePattern,
  pagination,
  PUBLISHED,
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
  id_type: string | null;
  id_value: string | null;
}

type ListFilters = Partial<
  Pick<PublicationListQuery, 'q' | 'disease' | 'yearFrom' | 'yearTo' | 'textLevel' | 'source'>
> & {
  page: number;
  pageSize: number;
};

function toSummary(row: ListRow): PublicationSummary {
  return {
    id: row.id,
    title: row.title,
    year: row.year,
    identifier:
      row.id_type && row.id_value ? publicationIdentifier(row.id_type, row.id_value) : null,
    source: row.source_name,
    sourceCode: row.source_code,
    textLevel: row.text_level,
  };
}

@Injectable()
export class PublicationsService {
  constructor(@Inject(Database) private readonly db: Database) {}

  async list(query: ListFilters): Promise<Page<PublicationSummary>> {
    const sql = this.buildWhere(query);
    const { limit, offset } = pagination(query.page, query.pageSize);

    const rows = await this.db.query<ListRow>(
      `select p.id, p.title, extract(year from p.published_on)::int as year, tl.code as text_level,
              src.code as source_code, src.name as source_name, ident.type as id_type, ident.value as id_value
       from publication p
       join lookup_text_level tl on tl.id = p.text_level_id
       left join lateral (
         select ds.code, ds.name from publication_source_record r
           join data_source ds on ds.id = r.data_source_id
         where r.publication_id = p.id order by r.retrieved_at desc limit 1) src on true
       left join lateral (
         select t.code as type, i.value from publication_identifier i
           join lookup_identifier_type t on t.id = i.identifier_type_id
         where i.publication_id = p.id order by array_position(${IDENTIFIER_ORDER}, t.code) limit 1) ident on true
       ${sql.where}
       order by p.published_on desc nulls last, p.title
       limit ${limit} offset ${offset}`,
      sql.params,
    );
    const [{ count } = { count: 0 }] = await this.db.query<{ count: number }>(
      `select count(*)::int as count from publication p join lookup_text_level tl on tl.id = p.text_level_id ${sql.where}`,
      sql.params,
    );
    return { items: rows.map(toSummary), total: count, page: query.page, pageSize: query.pageSize };
  }

  private buildWhere(query: ListFilters): { where: string; params: unknown[] } {
    const where = new Where().addRaw(`p.record_status_id = ${PUBLISHED}`);
    if (query.q) {
      where.add(
        (ph) => `(p.title ilike ${ph} escape '\\' or exists (
           select 1 from publication_identifier i where i.publication_id = p.id and i.value ilike ${ph} escape '\\'))`,
        likePattern(query.q),
      );
    }
    if (query.disease) {
      where.add(
        (
          ph,
        ) => `exists (select 1 from disease_publication_link l join disease d on d.id = l.disease_id
                         where l.publication_id = p.id and d.slug = ${ph} and l.review_status_id = ${APPROVED})`,
        query.disease,
      );
    }
    if (query.yearFrom)
      where.add((ph) => `p.published_on >= make_date(${ph}::int, 1, 1)`, query.yearFrom);
    if (query.yearTo)
      where.add((ph) => `p.published_on < make_date(${ph}::int + 1, 1, 1)`, query.yearTo);
    if (query.textLevel) {
      where.add((ph) => `tl.code = ${ph}`, query.textLevel);
    }
    if (query.source) {
      where.add(
        (
          ph,
        ) => `exists (select 1 from publication_source_record r join data_source ds on ds.id = r.data_source_id
                         where r.publication_id = p.id and ds.code = ${ph})`,
        query.source,
      );
    }
    return { where: where.sql, params: where.params };
  }

  async detail(id: string, userId: string): Promise<PublicationDetail> {
    if (!/^[0-9a-f-]{36}$/i.test(id))
      throw new NotFoundException({ message: 'Publication not found', code: 'not_found' });
    const [row] = await this.db.query<
      ListRow & {
        published_on: string | null;
        precision: DatePrecision | null;
        journal: string | null;
        source_url: string | null;
        abstract: string | null;
        retrieved_at: Date | null;
        saved: boolean;
      }
    >(
      `select p.id, p.title, extract(year from p.published_on)::int as year, tl.code as text_level,
              src.code as source_code, src.name as source_name, ident.type as id_type, ident.value as id_value,
              p.published_on::text as published_on, dp.code as precision, j.name as journal, p.source_url,
              (select body from publication_text t join lookup_text_level l on l.id = t.text_level_id
                 where t.publication_id = p.id and l.code = 'abstract') as abstract,
              (select max(r.retrieved_at) from publication_source_record r where r.publication_id = p.id) as retrieved_at,
              exists (select 1 from saved_publication sp where sp.publication_id = p.id and sp.user_id = $2) as saved
       from publication p
       join lookup_text_level tl on tl.id = p.text_level_id
       left join lookup_date_precision dp on dp.id = p.date_precision_id
       left join journal j on j.id = p.journal_id
       left join lateral (
         select ds.code, ds.name from publication_source_record r
           join data_source ds on ds.id = r.data_source_id
         where r.publication_id = p.id order by r.retrieved_at desc limit 1) src on true
       left join lateral (
         select t.code as type, i.value from publication_identifier i
           join lookup_identifier_type t on t.id = i.identifier_type_id
         where i.publication_id = p.id order by array_position(${IDENTIFIER_ORDER}, t.code) limit 1) ident on true
       where p.id = $1 and p.record_status_id = ${PUBLISHED}`,
      [id, userId],
    );
    if (!row) throw new NotFoundException({ message: 'Publication not found', code: 'not_found' });

    const [authors, identifiers, diseases] = await Promise.all([
      this.db.query<{ full_name: string }>(
        `select a.full_name from publication_author pa join author a on a.id = pa.author_id
         where pa.publication_id = $1 order by pa.position`,
        [id],
      ),
      this.db.query<{ type: string; value: string }>(
        `select t.code as type, i.value from publication_identifier i
           join lookup_identifier_type t on t.id = i.identifier_type_id
         where i.publication_id = $1 order by array_position(${IDENTIFIER_ORDER}, t.code)`,
        [id],
      ),
      this.db.query<{ slug: string; name: string }>(
        `select d.slug, d.name from disease_publication_link l join disease d on d.id = l.disease_id
         where l.publication_id = $1 and l.review_status_id = ${APPROVED} order by d.name`,
        [id],
      ),
    ]);

    return {
      ...toSummary(row),
      authors: authors.map((author) => author.full_name),
      journal: row.journal,
      publishedOn: row.published_on,
      datePrecision: row.precision,
      retrievedAt: row.retrieved_at ? row.retrieved_at.toISOString() : null,
      identifiers: identifiers.map((item) => publicationIdentifier(item.type, item.value)),
      sourceUrl: row.source_url,
      abstract: row.abstract,
      diseases,
      saved: row.saved,
    };
  }
}
