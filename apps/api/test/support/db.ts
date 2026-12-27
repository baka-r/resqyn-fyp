import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const MIGRATIONS = fileURLToPath(new URL('../../../../db/migrations/', import.meta.url));

const migrationFiles = (): string[] =>
  readdirSync(MIGRATIONS)
    .filter((file) => file.endsWith('.sql'))
    .sort();

function section(file: string, direction: 'up' | 'down'): string {
  const [up = '', down = ''] = readFileSync(`${MIGRATIONS}${file}`, 'utf8').split(
    /^-- migrate:down.*$/m,
  );
  return direction === 'up' ? up : down;
}

export interface TestDatabase {
  url: string;
  pool: pg.Pool;
  query<T extends pg.QueryResultRow = pg.QueryResultRow>(
    text: string,
    params?: unknown[],
  ): Promise<T[]>;
  /** Applies the next `count` migrations (all remaining when omitted). */
  migrateUp(count?: number): Promise<void>;
  migrateDown(count: number): Promise<void>;
  drop(): Promise<void>;
}

/**
 * A fresh database with an empty stand-in for GoTrue's session table. `migrations` limits how many
 * are applied at the start (for upgrade tests); by default all of them.
 */
export async function createTestDatabase(migrations?: number): Promise<TestDatabase> {
  const adminUrl = process.env['TEST_DATABASE_URL'];
  if (!adminUrl) throw new Error('TEST_DATABASE_URL is not set: run `pnpm test:integration`');
  const name = `t_${randomBytes(6).toString('hex')}`;
  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query(`create database ${name}`);
  await admin.end();

  const url = new URL(adminUrl);
  url.pathname = `/${name}`;
  const pool = new pg.Pool({
    connectionString: url.href,
    options: '-c search_path=resqyn,public',
    max: 10,
  });
  let applied = 0;

  // Each migration runs in one transaction with the default search_path, as dbmate does it.
  const run = async (sql: string): Promise<void> => {
    const client = new pg.Client({ connectionString: url.href });
    await client.connect();
    try {
      await client.query('begin');
      await client.query(sql);
      await client.query('commit');
    } finally {
      await client.end();
    }
  };

  const database: TestDatabase = {
    url: url.href,
    pool,
    query: async (text, params = []) => (await pool.query(text, params)).rows,
    migrateUp: async (count) => {
      const files = migrationFiles();
      const target = count === undefined ? files.length : applied + count;
      for (const file of files.slice(applied, target)) await run(section(file, 'up'));
      applied = Math.min(target, files.length);
    },
    migrateDown: async (count) => {
      const files = migrationFiles().slice(applied - count, applied);
      for (const file of files.reverse()) await run(section(file, 'down'));
      applied -= count;
    },
    drop: async () => {
      await pool.end();
      const client = new pg.Client({ connectionString: adminUrl });
      await client.connect();
      await client.query(`drop database if exists ${name} with (force)`);
      await client.end();
    },
  };

  await run('create schema auth; create table auth.sessions (id uuid primary key);');
  await database.migrateUp(migrations);
  return database;
}
