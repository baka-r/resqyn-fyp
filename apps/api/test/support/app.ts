import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SignJWT } from 'jose';
import type { Role } from '@resqyn/shared';
import { setupApp } from '../../src/setup-app.js';
import type { TestDatabase } from './db.js';

const SECRET = 'integration-test-secret-of-at-least-32-characters';

export interface Response<T> {
  status: number;
  body: T;
}

export interface TestApp {
  app: INestApplication;
  request<T = Record<string, unknown>>(
    method: string,
    path: string,
    options?: { token?: string; body?: unknown },
  ): Promise<Response<T>>;
  close(): Promise<void>;
}

/** The real application module (guards, pipes, services) on a test database. */
export async function startApp(
  database: TestDatabase,
  redisUrl = process.env['TEST_REDIS_URL'],
): Promise<TestApp> {
  process.env['NODE_ENV'] = 'test';
  process.env['DATABASE_URL'] = database.url;
  process.env['REDIS_URL'] = redisUrl;
  process.env['GOTRUE_URL'] = 'http://127.0.0.1:1';
  process.env['GOTRUE_JWT_SECRET'] = SECRET;
  // Imported here: ConfigModule reads the environment when the module is loaded.
  const { AppModule } = await import('../../src/app.module.js');
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = module.createNestApplication({ logger: false });
  setupApp(app, ['http://localhost:3000']);
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();

  return {
    app,
    async request<T>(
      method: string,
      path: string,
      options: { token?: string; body?: unknown } = {},
    ): Promise<Response<T>> {
      const response = await fetch(`${base}/api/v1${path}`, {
        method,
        headers: {
          ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
          ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
      });
      const text = await response.text();
      return { status: response.status, body: (text ? JSON.parse(text) : null) as T };
    },
    close: () => app.close(),
  };
}

export interface TestUser {
  id: string;
  authUserId: string;
  sessionId: string;
  email: string;
  token: string;
}

export async function accessToken(
  user: { authUserId: string; sessionId: string; email: string },
  options: { secret?: string; expiresIn?: string | number } = {},
): Promise<string> {
  return new SignJWT({ email: user.email, session_id: user.sessionId })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(user.authUserId)
    .setAudience('authenticated')
    .setIssuedAt()
    .setExpirationTime(options.expiresIn ?? '15m')
    .sign(new TextEncoder().encode(options.secret ?? SECRET));
}

/** A signed-in account with the given roles: app_user, user_role and a live session. */
export async function createUser(
  database: TestDatabase,
  roles: Role[],
  options: { active?: boolean } = {},
): Promise<TestUser> {
  const authUserId = randomUUID();
  const sessionId = randomUUID();
  const email = `${authUserId.slice(0, 8)}@integration.test`;
  const [row] = await database.query<{ id: string }>(
    `insert into app_user (auth_user_id, email, display_name, is_active)
     values ($1, $2, $3, $4) returning id`,
    [
      authUserId,
      email,
      roles.includes('admin') ? 'Test Admin' : 'Test Researcher',
      options.active ?? true,
    ],
  );
  const id = row!.id;
  await database.query(
    `insert into user_role (user_id, role_id) select $1, id from role where code = any($2)`,
    [id, roles],
  );
  await database.query('insert into auth.sessions (id) values ($1)', [sessionId]);
  const user = { id, authUserId, sessionId, email };
  return { ...user, token: await accessToken(user) };
}
