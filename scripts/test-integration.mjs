// Runs the API integration tests against a throwaway PostgreSQL and Redis in Docker.
//   pnpm test:integration [vitest arguments]
// Both containers get a random password and port and are removed afterwards. The stack's own
// database and volumes are never touched.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const name = `resqyn-it-${process.pid}`;
const postgres = `${name}-db`;
const redis = `${name}-redis`;
const password = randomBytes(16).toString('hex');

function docker(args, { allowFailure = false } = {}) {
  const result = spawnSync('docker', args, { encoding: 'utf8' });
  if (result.status !== 0 && !allowFailure) {
    throw new Error(`docker ${args[0]} failed: ${result.stderr.trim()}`);
  }
  return result;
}

const hostPort = (container, port) =>
  docker(['port', container, port]).stdout.trim().split('\n')[0].split(':').pop();

function waitFor(container, command) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (docker(['exec', container, ...command], { allowFailure: true }).status === 0) return;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
  }
  throw new Error(`${container} did not become ready`);
}

let status = 1;
try {
  docker([
    'run',
    '-d',
    '--name',
    postgres,
    '-e',
    `POSTGRES_PASSWORD=${password}`,
    '-e',
    'POSTGRES_USER=resqyn_owner',
    '-e',
    'POSTGRES_DB=postgres',
    '-p',
    '127.0.0.1::5432',
    'pgvector/pgvector:pg17',
  ]);
  docker(['run', '-d', '--name', redis, '-p', '127.0.0.1::6379', 'redis:7-alpine']);
  // -h 127.0.0.1 waits for the real server, not the temporary one used during initialisation.
  waitFor(postgres, ['pg_isready', '-h', '127.0.0.1', '-U', 'resqyn_owner']);
  waitFor(redis, ['redis-cli', 'ping']);

  const api = join(root, 'apps', 'api');
  const require = createRequire(join(api, 'package.json'));
  const vitest = join(dirname(require.resolve('vitest/package.json')), 'vitest.mjs');
  const result = spawnSync(
    process.execPath,
    [vitest, 'run', '-c', 'vitest.integration.config.ts', ...process.argv.slice(2)],
    {
      cwd: api,
      stdio: 'inherit',
      env: {
        ...process.env,
        TEST_DATABASE_URL: `postgres://resqyn_owner:${password}@127.0.0.1:${hostPort(postgres, '5432/tcp')}/postgres`,
        TEST_REDIS_URL: `redis://127.0.0.1:${hostPort(redis, '6379/tcp')}`,
      },
    },
  );
  status = result.status ?? 1;
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
} finally {
  docker(['rm', '-f', '-v', postgres, redis], { allowFailure: true });
}
process.exit(status);
