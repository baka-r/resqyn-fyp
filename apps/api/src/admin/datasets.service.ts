import { ConflictException, Inject, Injectable } from '@nestjs/common';
import {
  PUBLISH_LOCK_KEY,
  type DatasetPreview,
  type DatasetVersionSummary,
  type Page,
} from '@resqyn/shared';
import { Database } from '../database/database.service.js';

type Changes = Pick<DatasetPreview, 'publications' | 'studies' | 'links'>;

interface VersionRow {
  version_label: string;
  published_at: Date;
  published_by: string | null;
  note: string | null;
  publication_count: number;
  study_count: number;
  link_count: number;
  is_current: boolean;
}

const VERSION_COLUMNS = `v.version_label, v.published_at, coalesce(u.display_name, u.email) as published_by,
  v.note, v.publication_count, v.study_count, v.link_count, v.is_current`;

function toVersion(row: VersionRow): DatasetVersionSummary {
  return {
    label: row.version_label,
    publishedAt: row.published_at.toISOString(),
    publishedBy: row.published_by,
    note: row.note,
    publications: row.publication_count,
    studies: row.study_count,
    links: row.link_count,
    isCurrent: row.is_current,
  };
}

const hasChanges = (changes: Changes): boolean =>
  [changes.publications, changes.studies, changes.links].some(
    (part) => part.added + part.changed + part.removed > 0,
  );

/**
 * Dataset versions (PB-21). The eligibility rules and the copy itself live in the database
 * (resqyn.publish_dataset), so the API, the command line and the upgrade share one definition.
 */
@Injectable()
export class DatasetsService {
  constructor(@Inject(Database) private readonly db: Database) {}

  async preview(): Promise<DatasetPreview> {
    const [row, counts] = await Promise.all([
      this.db.one<{ changes: Changes }>(`select dataset_changes() as changes`),
      this.db.one<{
        version_label: string | null;
        published_at: Date | null;
        pending: number;
        rejected: number;
      }>(
        `select v.version_label, v.published_at,
           (select count(*)::int from disease_publication_link l
              join lookup_link_review_status s on s.id = l.review_status_id
             where s.code in ('needs_review', 'proposed'))
         + (select count(*)::int from disease_study_link l
              join lookup_link_review_status s on s.id = l.review_status_id
             where s.code in ('needs_review', 'proposed')) as pending,
           (select count(*)::int from publication p
              join lookup_record_status s on s.id = p.record_status_id where s.code = 'rejected')
         + (select count(*)::int from study st
              join lookup_record_status s on s.id = st.record_status_id where s.code = 'rejected') as rejected
         from (select 1) one left join dataset_version v on v.is_current`,
      ),
    ]);
    if (!row || !counts) throw new Error('The dataset preview query returned nothing');
    const { changes } = row;
    return {
      current:
        counts.version_label && counts.published_at
          ? { label: counts.version_label, publishedAt: counts.published_at.toISOString() }
          : null,
      publications: changes.publications,
      studies: changes.studies,
      links: changes.links,
      pendingLinks: counts.pending,
      rejectedRecords: counts.rejected,
      canPublish: hasChanges(changes),
    };
  }

  async list(page: number, pageSize: number): Promise<Page<DatasetVersionSummary>> {
    const [rows, total] = await Promise.all([
      this.db.query<VersionRow>(
        `select ${VERSION_COLUMNS} from dataset_version v
           left join app_user u on u.id = v.created_by
          where v.version_number is not null
          order by v.version_number desc limit $1 offset $2`,
        [pageSize, (page - 1) * pageSize],
      ),
      this.db.one<{ count: number }>(
        `select count(*)::int as count from dataset_version where version_number is not null`,
      ),
    ]);
    return { items: rows.map(toVersion), total: total?.count ?? 0, page, pageSize };
  }

  /**
   * Publishes the next version in one transaction. Refused when it would be identical to the current
   * one, so a double click or a repeated request does not create an empty version.
   */
  async publish(userId: string, note: string | undefined): Promise<DatasetVersionSummary> {
    const id = await this.db.transaction(async (client) => {
      // Exclusive before looking for changes: a second request waits and then sees none.
      await client.query('select pg_advisory_xact_lock($1)', [PUBLISH_LOCK_KEY]);
      const changes = await client.query<{ changes: Changes }>(
        'select dataset_changes() as changes',
      );
      const current = changes.rows[0]?.changes;
      if (!current || !hasChanges(current)) {
        throw new ConflictException({
          message: 'There is nothing new to publish',
          code: 'nothing_to_publish',
        });
      }
      const published = await client.query<{ id: string }>('select publish_dataset($1, $2) as id', [
        userId,
        note?.length ? note : null,
      ]);
      return published.rows[0]?.id;
    });
    const row = await this.db.one<VersionRow>(
      `select ${VERSION_COLUMNS} from dataset_version v left join app_user u on u.id = v.created_by
        where v.id = $1`,
      [id],
    );
    if (!row) throw new Error('The published version was not found');
    return toVersion(row);
  }
}
