import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { DatasetVersionRef } from '@resqyn/shared';
import { Database } from '../database/database.service.js';

export interface CurrentVersion extends DatasetVersionRef {
  id: string;
}

export const versionRef = (version: CurrentVersion): DatasetVersionRef => ({
  label: version.label,
  publishedAt: version.publishedAt,
});

/**
 * Researcher views read one published dataset version: the current one (PB-21). A request that names
 * an older version is refused, so counts, pages and details can never mix two versions.
 */
@Injectable()
export class DatasetReader {
  constructor(@Inject(Database) private readonly db: Database) {}

  async current(requested?: string): Promise<CurrentVersion | null> {
    const row = await this.db.one<{ id: string; version_label: string; published_at: Date }>(
      `select id, version_label, published_at from dataset_version where is_current`,
    );
    if (requested && requested !== row?.version_label) {
      throw new ConflictException({
        message: 'This dataset version is no longer current',
        code: 'dataset_version_superseded',
      });
    }
    return row
      ? { id: row.id, label: row.version_label, publishedAt: row.published_at.toISOString() }
      : null;
  }

  /** A disease filter must name a pilot disease: "not in the pilot" is not an empty result. */
  async requirePilotDisease(slug: string): Promise<void> {
    const found = await this.db.one(`select 1 from disease where slug = $1 and in_pilot`, [slug]);
    if (!found) {
      throw new NotFoundException({
        message: 'This disease is not in the pilot',
        code: 'not_in_pilot',
      });
    }
  }
}
