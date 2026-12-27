import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { DataSourceCode, DetailQuery, EvidenceType, SourceIdentity } from '@resqyn/shared';
import { Database } from '../database/database.service.js';
import { DatasetReader, versionRef } from './dataset.js';
import { missingPublicationIdentifiers, publicationIdentifier, studyIdentifier } from './sql.js';

interface IdentityRow {
  title: string;
  source_code: DataSourceCode;
  source_name: string;
  source_record_id: string;
  source_url: string | null;
  retrieved_at: Date;
  source_updated_on: string | null;
}

/** Where a published record came from: identifiers, source link and dates (PB-19). */
@Injectable()
export class EvidenceService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(DatasetReader) private readonly dataset: DatasetReader,
  ) {}

  async identity(type: EvidenceType, id: string, query: DetailQuery): Promise<SourceIdentity> {
    const version = await this.dataset.current(query.version);
    const unavailable = new NotFoundException({
      message: 'This record is not available',
      code: 'not_found',
    });
    if (!version) throw unavailable;

    const table = type === 'publication' ? 'published_publication' : 'published_study';
    const key = type === 'publication' ? 'publication_id' : 'study_id';
    const extra = type === 'publication' ? 'identifiers' : 'nct_id';
    const row = await this.db.one<
      IdentityRow & { identifiers?: Array<{ type: string; value: string }>; nct_id?: string }
    >(
      `select title, source_code, source_name, source_record_id, source_url, retrieved_at,
              source_updated_on::text as source_updated_on, ${extra}
         from ${table} where dataset_version_id = $1 and ${key} = $2`,
      [version.id, id],
    );
    if (!row) throw unavailable;

    const identifiers =
      type === 'publication'
        ? (row.identifiers ?? []).map((item) => publicationIdentifier(item.type, item.value))
        : [studyIdentifier(row.nct_id ?? '')];
    return {
      type,
      recordId: id,
      title: row.title,
      source: { code: row.source_code, name: row.source_name },
      sourceRecordId: row.source_record_id,
      identifiers,
      missingIdentifiers: type === 'publication' ? missingPublicationIdentifiers(identifiers) : [],
      sourceUrl: row.source_url,
      retrievedAt: row.retrieved_at.toISOString(),
      sourceUpdatedOn: row.source_updated_on,
      datasetVersion: versionRef(version),
    };
  }
}
