/**
 * Creates the local demo accounts (a researcher and an admin) in GoTrue and in app_user.
 * Idempotent. Credentials come from the environment (the git-ignored .env); nothing is printed
 * except the e-mail addresses.   docker compose --profile tools run --rm seed
 */
import pg from 'pg';

interface Account {
  email: string;
  password: string;
  displayName: string;
  roles: ('researcher' | 'admin')[];
}

const gotrueUrl = (process.env['GOTRUE_URL'] ?? 'http://localhost:9999').replace(/\/$/, '');

function accountsFromEnv(): Account[] {
  const accounts: Account[] = [];
  const researcher = [
    process.env['DEMO_RESEARCHER_EMAIL'],
    process.env['DEMO_RESEARCHER_PASSWORD'],
  ];
  const admin = [process.env['DEMO_ADMIN_EMAIL'], process.env['DEMO_ADMIN_PASSWORD']];
  if (researcher[0] && researcher[1]) {
    accounts.push({
      email: researcher[0],
      password: researcher[1],
      displayName: 'Demo Researcher',
      roles: ['researcher'],
    });
  }
  if (admin[0] && admin[1]) {
    accounts.push({
      email: admin[0],
      password: admin[1],
      displayName: 'Demo Admin',
      roles: ['researcher', 'admin'],
    });
  }
  return accounts;
}

async function gotrue(
  path: string,
  body: unknown,
): Promise<{ status: number; json: Record<string, unknown> }> {
  const response = await fetch(`${gotrueUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  return {
    status: response.status,
    json: (await response.json().catch(() => ({}))) as Record<string, unknown>,
  };
}

/** Signs the account up, or signs it in when it already exists, and returns its GoTrue user id. */
async function ensureGoTrueUser(account: Account): Promise<string> {
  const signUp = await gotrue('/signup', {
    email: account.email,
    password: account.password,
    data: { display_name: account.displayName },
  });
  if (signUp.status < 300) {
    const user = (signUp.json['user'] ?? signUp.json) as { id?: string };
    if (user.id) return user.id;
  }
  const signIn = await gotrue('/token?grant_type=password', {
    email: account.email,
    password: account.password,
  });
  const user = signIn.json['user'] as { id?: string } | undefined;
  if (signIn.status === 200 && user?.id) return user.id;
  throw new Error(
    `Could not create or sign in ${account.email} (HTTP ${signUp.status}/${signIn.status})`,
  );
}

async function main(): Promise<void> {
  const accounts = accountsFromEnv();
  if (accounts.length === 0) {
    console.warn('[seed] DEMO_* variables are not set: nothing to do.');
    return;
  }
  const pool = new pg.Pool({
    connectionString: process.env['DATABASE_URL'],
    options: '-c search_path=resqyn,public',
  });
  try {
    for (const account of accounts) {
      const authUserId = await ensureGoTrueUser(account);
      const { rows } = await pool.query<{ id: string }>(
        `insert into app_user (auth_user_id, email, display_name) values ($1, $2, $3)
         on conflict (auth_user_id) do update set email = excluded.email returning id`,
        [authUserId, account.email, account.displayName],
      );
      const userId = rows[0]?.id;
      for (const role of account.roles) {
        await pool.query(
          `insert into user_role (user_id, role_id) select $1, id from role where code = $2 on conflict do nothing`,
          [userId, role],
        );
      }
      console.warn(`[seed] ${account.email}: ${account.roles.join(', ')}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(`[seed] failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
