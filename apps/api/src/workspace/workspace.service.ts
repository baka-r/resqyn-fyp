import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { recordIdSchema, type SavedRecord } from '@resqyn/shared';
import { Database } from '../database/database.service.js';

type Kind = 'publication' | 'study';

/** A user's saved records and private notes. Notes are never read by any other user or the AI. */
@Injectable()
export class WorkspaceService {
  constructor(@Inject(Database) private readonly db: Database) {}

  async list(userId: string): Promise<SavedRecord[]> {
    const rows = await this.db.query<{
      id: string;
      kind: Kind;
      record_id: string;
      title: string;
      subtitle: string | null;
      saved_at: Date;
      notes: { id: string; body: string; updatedAt: string }[];
    }>(
      `select * from (
         select sp.id, 'publication'::text as kind, p.id as record_id,
                coalesce((select x.title from published_publication x
                            join dataset_version v on v.id = x.dataset_version_id and v.is_current
                           where x.publication_id = p.id), p.title) as title,
                (select upper(t.code) || ' ' || i.value from publication_identifier i
                   join lookup_identifier_type t on t.id = i.identifier_type_id
                  where i.publication_id = p.id order by array_position(array['pmid','pmcid','doi'], t.code) limit 1) as subtitle,
                sp.created_at as saved_at,
                coalesce((select json_agg(json_build_object('id', n.id, 'body', n.body, 'updatedAt', n.updated_at)
                                          order by n.updated_at desc)
                          from note_on_publication n where n.saved_publication_id = sp.id), '[]'::json) as notes
         from saved_publication sp join publication p on p.id = sp.publication_id
         where sp.user_id = $1
         union all
         select ss.id, 'study', s.id,
                coalesce((select x.title from published_study x
                            join dataset_version v on v.id = x.dataset_version_id and v.is_current
                           where x.study_id = s.id), s.title),
                (select i.value from study_identifier i where i.study_id = s.id limit 1),
                ss.created_at,
                coalesce((select json_agg(json_build_object('id', n.id, 'body', n.body, 'updatedAt', n.updated_at)
                                          order by n.updated_at desc)
                          from note_on_study n where n.saved_study_id = ss.id), '[]'::json)
         from saved_study ss join study s on s.id = ss.study_id
         where ss.user_id = $1
       ) saved order by saved_at desc`,
      [userId],
    );
    return rows.map((row) => ({
      id: row.id,
      kind: row.kind,
      recordId: row.record_id,
      title: row.title,
      subtitle: row.subtitle ?? '',
      savedAt: row.saved_at.toISOString(),
      notes: row.notes,
    }));
  }

  async save(userId: string, kind: Kind, recordId: string): Promise<void> {
    this.assertId(recordId);
    const [recordTable, savedTable, column] = this.tables(kind);
    // Only a record of the current dataset version can be saved.
    const exists = await this.db.one(
      `select 1 from published_${recordTable} x
         join dataset_version v on v.id = x.dataset_version_id and v.is_current
        where x.${column} = $1`,
      [recordId],
    );
    if (!exists) throw new NotFoundException({ message: 'Record not found', code: 'not_found' });
    await this.db.query(
      `insert into ${savedTable} (user_id, ${column}) values ($1, $2) on conflict do nothing`,
      [userId, recordId],
    );
  }

  async remove(userId: string, kind: Kind, recordId: string): Promise<void> {
    this.assertId(recordId);
    const [, savedTable, column] = this.tables(kind);
    await this.db.query(`delete from ${savedTable} where user_id = $1 and ${column} = $2`, [
      userId,
      recordId,
    ]);
  }

  /** Each saved record has one private note: saving replaces its text. */
  async saveNote(userId: string, kind: Kind, recordId: string, body: string): Promise<void> {
    this.assertId(recordId);
    const [, savedTable, column] = this.tables(kind);
    const noteTable = kind === 'publication' ? 'note_on_publication' : 'note_on_study';
    const noteFk = kind === 'publication' ? 'saved_publication_id' : 'saved_study_id';
    const saved = await this.db.one<{ id: string }>(
      `select id from ${savedTable} where user_id = $1 and ${column} = $2`,
      [userId, recordId],
    );
    if (!saved)
      throw new NotFoundException({
        message: 'Save the record before adding a note',
        code: 'not_saved',
      });
    const updated = await this.db.query(
      `update ${noteTable} set body = $2 where ${noteFk} = $1 returning id`,
      [saved.id, body],
    );
    if (updated.length === 0) {
      await this.db.query(`insert into ${noteTable} (${noteFk}, body) values ($1, $2)`, [
        saved.id,
        body,
      ]);
    }
  }

  private tables(kind: Kind): [string, string, string] {
    return kind === 'publication'
      ? ['publication', 'saved_publication', 'publication_id']
      : ['study', 'saved_study', 'study_id'];
  }

  private assertId(id: string): void {
    if (!recordIdSchema.safeParse(id).success)
      throw new NotFoundException({ message: 'Record not found', code: 'not_found' });
  }
}
