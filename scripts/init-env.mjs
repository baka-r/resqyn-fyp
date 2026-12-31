// Creates a git-ignored .env with random secrets from .env.example. Leaves an existing .env alone.
//   node scripts/init-env.mjs [--force]
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createConnection } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const target = join(root, '.env');
const force = process.argv.includes('--force');

const secret = (bytes) => randomBytes(bytes).toString('base64url');

if (existsSync(target) && !force) {
  // Settings added by later releases are appended; nothing already there is changed or printed.
  const current = readFileSync(target, 'utf8');
  const added = [
    ['AI_DB_PASSWORD', secret(24)],
    ['GROQ_API_KEY', ''],
  ].filter(([key]) => !new RegExp(`^${key}=`, 'm').test(current));
  if (added.length > 0) {
    appendFileSync(target, `\n${added.map(([key, value]) => `${key}=${value}`).join('\n')}\n`);
    console.log(`.env: added ${added.map(([key]) => key).join(', ')}.`);
  } else {
    console.log('.env already exists, leaving it unchanged (use --force to regenerate).');
  }
  process.exit(0);
}
const password = () => `${secret(18)}Aa1`;

function portIsFree(port) {
  // A connection attempt is more reliable than a bind test on Windows, where listeners can overlap.
  return new Promise((resolve) => {
    const socket = createConnection({ port, host: '127.0.0.1', timeout: 500 });
    socket.once('connect', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(true));
  });
}

async function firstFreePort(preferred) {
  for (let port = preferred; port < preferred + 50; port += 1) {
    if (await portIsFree(port)) return port;
  }
  return preferred;
}

const postgresPassword = secret(24);
const values = {
  POSTGRES_PASSWORD: postgresPassword,
  AUTH_DB_PASSWORD: secret(24),
  AI_DB_PASSWORD: secret(24),
  GOTRUE_JWT_SECRET: secret(48),
  DEMO_RESEARCHER_PASSWORD: password(),
  DEMO_ADMIN_PASSWORD: password(),
  WEB_PORT: String(await firstFreePort(3000)),
  API_PORT: String(await firstFreePort(4000)),
  MAILPIT_PORT: String(await firstFreePort(8025)),
};

let text = readFileSync(join(root, '.env.example'), 'utf8');
for (const [key, value] of Object.entries(values)) {
  text = text.replace(new RegExp(`^${key}=.*$`, 'm'), `${key}=${value}`);
}
// Keep the host-side DATABASE_URL consistent with the generated password.
text = text.replace(
  /^DATABASE_URL=.*$/m,
  `DATABASE_URL=postgres://resqyn_owner:${postgresPassword}@localhost:5432/resqyn?sslmode=disable`,
);
writeFileSync(target, text, { mode: 0o600 });
console.log(
  `.env created (ports: web ${values.WEB_PORT}, api ${values.API_PORT}). Secrets are not printed.`,
);
