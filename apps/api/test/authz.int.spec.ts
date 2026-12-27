/** PB-12: admin-only endpoints reject unauthorized requests. */
import { randomUUID } from 'node:crypto';
import { AdminController } from '../src/admin/admin.controller.js';
import { accessToken, createUser, startApp, type TestApp, type TestUser } from './support/app.js';
import { createTestDatabase, type TestDatabase } from './support/db.js';

const missing = randomUUID();

/** Every admin route: handler, request and the status an administrator gets on an empty database. */
const ROUTES: Array<[string, string, string, number, unknown?]> = [
  ['runs', 'GET', '/admin/import-runs', 200],
  ['errors', 'GET', `/admin/import-runs/${missing}/errors`, 404],
  ['start', 'POST', '/admin/imports', 202, { source: 'europe_pmc', diseaseSlug: 'fabry-disease' }],
  ['links', 'GET', '/admin/links', 200],
  ['review', 'PATCH', `/admin/links/publication/${missing}`, 404, { decision: 'approved' }],
  ['review', 'PATCH', `/admin/links/study/${missing}`, 404, { decision: 'rejected' }],
  ['versions', 'GET', '/admin/datasets', 200],
  ['preview', 'GET', '/admin/datasets/preview', 200],
  ['publish', 'POST', '/admin/datasets/publish', 409, {}],
];

let database: TestDatabase;
let api: TestApp;
let admin: TestUser;
let researcher: TestUser;

beforeAll(async () => {
  database = await createTestDatabase();
  api = await startApp(database);
  admin = await createUser(database, ['researcher', 'admin']);
  researcher = await createUser(database, ['researcher']);
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('PB-12 admin access control', () => {
  it('S2-TC-01 the matrix covers every handler of the admin controller', () => {
    const handlers = Object.getOwnPropertyNames(AdminController.prototype).filter(
      (name) => name !== 'constructor',
    );
    expect(new Set(ROUTES.map(([handler]) => handler))).toEqual(new Set(handlers));
  });

  it.each(ROUTES)(
    'S2-TC-02 %s: %s %s refuses visitors (401) and researchers (403)',
    async (_handler, method, path, _status, body) => {
      const anonymous = await api.request(method, path, { body });
      expect(anonymous.status).toBe(401);
      expect(anonymous.body).toMatchObject({ code: 'unauthenticated' });

      const forbidden = await api.request(method, path, { token: researcher.token, body });
      expect(forbidden.status).toBe(403);
      expect(forbidden.body).toMatchObject({ code: 'forbidden' });
    },
  );

  it.each(ROUTES)(
    'S2-TC-03 %s: %s %s lets an administrator through',
    async (_handler, method, path, status, body) => {
      const response = await api.request(method, path, { token: admin.token, body });
      expect(response.status).toBe(status);
    },
  );

  it('S2-TC-04 refused requests change nothing', async () => {
    const [before] = await database.query<{ n: number }>(
      `select count(*)::int as n from audit_log where actor_user_id = $1`,
      [researcher.id],
    );
    await api.request('POST', '/admin/datasets/publish', { token: researcher.token, body: {} });
    await api.request('POST', '/admin/imports', {
      token: researcher.token,
      body: { source: 'europe_pmc' },
    });
    const [after] = await database.query<{ n: number }>(
      `select count(*)::int as n from audit_log where actor_user_id = $1`,
      [researcher.id],
    );
    expect(after!.n).toBe(before!.n);
  });

  it('S2-TC-05 rejects forged, expired, signed-out and deactivated sessions', async () => {
    const path = '/admin/import-runs';
    const forged = await accessToken(admin, { secret: 'x'.repeat(48) });
    expect((await api.request('GET', path, { token: forged })).status).toBe(401);

    const expired = await accessToken(admin, { expiresIn: Math.floor(Date.now() / 1000) - 60 });
    expect((await api.request('GET', path, { token: expired })).body).toMatchObject({
      code: 'token_expired',
    });

    const signedOut = await createUser(database, ['admin']);
    await database.query('delete from auth.sessions where id = $1', [signedOut.sessionId]);
    expect((await api.request('GET', path, { token: signedOut.token })).body).toMatchObject({
      code: 'session_ended',
    });

    const inactive = await createUser(database, ['admin'], { active: false });
    expect((await api.request('GET', path, { token: inactive.token })).body).toMatchObject({
      code: 'account_inactive',
    });
  });

  it('S2-TC-06 a role removed from the account takes effect on the next request', async () => {
    const demoted = await createUser(database, ['researcher', 'admin']);
    expect((await api.request('GET', '/admin/links', { token: demoted.token })).status).toBe(200);
    await database.query(
      `delete from user_role where user_id = $1
        and role_id = (select id from role where code = 'admin')`,
      [demoted.id],
    );
    expect((await api.request('GET', '/admin/links', { token: demoted.token })).status).toBe(403);
  });
});
