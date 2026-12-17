import { Inject, Injectable } from '@nestjs/common';
import type { Role } from '@resqyn/shared';
import { Database } from '../database/database.service.js';

export interface UserRecord {
  id: string;
  authUserId: string;
  email: string;
  displayName: string | null;
  isActive: boolean;
  roles: Role[];
}

interface UserRow {
  id: string;
  auth_user_id: string;
  email: string;
  display_name: string | null;
  is_active: boolean;
  deleted_at: Date | null;
  roles: Role[];
}

const SELECT_USER = `
  select u.id, u.auth_user_id, u.email, u.display_name, u.is_active, u.deleted_at,
         coalesce(array_agg(r.code order by r.code) filter (where r.code is not null), '{}') as roles
  from app_user u
  left join user_role ur on ur.user_id = u.id
  left join role r on r.id = ur.role_id`;

function toRecord(row: UserRow): UserRecord {
  return {
    id: row.id,
    authUserId: row.auth_user_id,
    email: row.email,
    displayName: row.display_name,
    isActive: row.is_active && row.deleted_at === null,
    roles: row.roles,
  };
}

/** app_user, role and user_role access. Passwords never reach this table: GoTrue owns them. */
@Injectable()
export class UsersRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  async findByAuthUserId(authUserId: string): Promise<UserRecord | null> {
    const row = await this.db.one<UserRow>(
      `${SELECT_USER} where u.auth_user_id = $1 group by u.id`,
      [authUserId],
    );
    return row ? toRecord(row) : null;
  }

  /**
   * Returns the app_user for a GoTrue user, creating it (with the researcher role) the first time
   * the person registers or signs in. A row with the same e-mail but no auth id is adopted.
   */
  async ensureForAuthUser(input: {
    authUserId: string;
    email: string;
    displayName: string | null;
  }): Promise<UserRecord> {
    const existing = await this.findByAuthUserId(input.authUserId);
    if (existing) return existing;

    await this.db.transaction(async (client) => {
      const adopted = await client.query<{ id: string }>(
        `update app_user set auth_user_id = $1, updated_at = now()
         where email = $2 and auth_user_id is null and deleted_at is null returning id`,
        [input.authUserId, input.email],
      );
      let userId = adopted.rows[0]?.id;
      if (!userId) {
        const inserted = await client.query<{ id: string }>(
          `insert into app_user (auth_user_id, email, display_name) values ($1, $2, $3) returning id`,
          [input.authUserId, input.email, input.displayName],
        );
        userId = inserted.rows[0]?.id;
      }
      await client.query(
        `insert into user_role (user_id, role_id)
         select $1, id from role where code = 'researcher' on conflict do nothing`,
        [userId],
      );
    });
    const created = await this.findByAuthUserId(input.authUserId);
    if (!created) throw new Error('app_user was not created');
    return created;
  }

  async grantRole(userId: string, role: Role): Promise<void> {
    await this.db.query(
      `insert into user_role (user_id, role_id) select $1, id from role where code = $2
       on conflict do nothing`,
      [userId, role],
    );
  }

  async updateDisplayName(userId: string, displayName: string): Promise<void> {
    await this.db.query(`update app_user set display_name = $2 where id = $1`, [
      userId,
      displayName,
    ]);
  }

  /** Soft delete: the row stays for audit and foreign keys, the e-mail is freed for re-registration. */
  async softDelete(userId: string): Promise<void> {
    await this.db.query(
      `update app_user
       set is_active = false, deleted_at = now(), display_name = null,
           email = 'deleted+' || id::text || '@invalid.local'
       where id = $1`,
      [userId],
    );
  }

  /** True while the GoTrue session exists. Logging out deletes it, so tokens stop working at once. */
  async sessionExists(sessionId: string): Promise<boolean> {
    const rows = await this.db.query(`select 1 from auth.sessions where id = $1`, [sessionId]);
    return rows.length > 0;
  }
}
