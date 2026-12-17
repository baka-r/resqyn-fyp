// Verifies the database against db/verify.sql inside the running Postgres container.
//   node scripts/db-verify.mjs [--reset]
// With --reset the resqyn schema is dropped and every migration is re-applied first (S1-5).
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const compose = ['compose'];
const run = (args, input) =>
  spawnSync('docker', [...compose, ...args], { cwd: root, input, encoding: 'utf8' });

if (process.argv.includes('--reset')) {
  console.log(
    'Dropping schema resqyn and the migration record, then re-applying every migration...',
  );
  const drop = run(
    [
      'exec',
      '-T',
      'postgres',
      'sh',
      '-c',
      'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"',
    ],
    'drop schema if exists resqyn cascade; drop table if exists public.schema_migrations;',
  );
  if (drop.status !== 0) {
    console.error(drop.stderr);
    process.exit(1);
  }
  const migrate = run(['run', '--rm', 'migrate', '--wait', 'up']);
  process.stdout.write(
    migrate.stdout
      .split('\n')
      .filter((l) => /Appl/.test(l))
      .join('\n') + '\n',
  );
  if (migrate.status !== 0) {
    console.error(migrate.stderr);
    process.exit(1);
  }
}

const sql = readFileSync(join(root, 'db', 'verify.sql'), 'utf8');
const result = run(
  [
    'exec',
    '-T',
    'postgres',
    'sh',
    '-c',
    'psql -At -F "|" -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"',
  ],
  sql,
);
if (result.status !== 0) {
  console.error(result.stderr);
  process.exit(1);
}
let failed = 0;
for (const line of result.stdout.trim().split('\n')) {
  const [name, ok, detail] = line.split('|');
  const pass = ok === 't';
  if (!pass) failed += 1;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name} (${detail})`);
}
if (failed > 0) {
  console.error(`${failed} check(s) failed`);
  process.exit(1);
}
console.log('Database verification passed.');
