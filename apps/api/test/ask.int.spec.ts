/** Ask Resqyn over the real API and database (PB-37, PB-39, PB-41, PB-67, PB-69). */
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { AskReply } from '@resqyn/shared';
import { createUser, startApp, type TestApp, type TestUser } from './support/app.js';
import { importPublications, importStudies, publish } from './support/data.js';
import { createTestDatabase, type TestDatabase } from './support/db.js';

let database: TestDatabase;
let api: TestApp;
let service: Server;
let researcher: TestUser;
let other: TestUser;
/** What the stand-in answer service was asked, and what it answers. */
const asked: Array<Record<string, string>> = [];
let publicationId: string;

beforeAll(async () => {
  database = await createTestDatabase();
  service = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk) => (body += chunk));
    request.on('end', () => {
      const question = JSON.parse(body) as Record<string, string>;
      asked.push(question);
      if (question['question']!.includes('broken')) {
        response.writeHead(503).end();
        return;
      }
      response.writeHead(200, { 'Content-Type': 'application/json' }).end(
        JSON.stringify({
          outcome: 'answered',
          claims: [
            { text: 'Kidney function was followed.', sources: [1] },
            { text: 'A sentence with no record.', sources: [7] },
          ],
          records: [{ ref: 1, type: 'publication', id: publicationId }],
          model: 'test-model',
          prompt_version: 'ask-1',
        }),
      );
    });
  });
  await new Promise<void>((resolve) => service.listen(0, '127.0.0.1', resolve));
  process.env['AI_SERVICE_URL'] = `http://127.0.0.1:${(service.address() as AddressInfo).port}`;
  api = await startApp(database);
  researcher = await createUser(database, ['researcher']);
  other = await createUser(database, ['researcher']);
  await importPublications(database, 'fabry-disease', [
    {
      pmid: '21',
      title: 'Fabry disease and kidney function',
      abstract: 'Kidney function was followed in a cohort.',
      date: '2025-02-01',
    },
    { pmid: '22', title: 'Fabry disease heart findings', date: '2023-02-01' },
  ]);
  await importStudies(database, 'fabry-disease', [
    {
      nctId: 'NCT30000001',
      title: 'Fabry disease enzyme study',
      status: 'RECRUITING',
      phases: ['PHASE3'],
    },
    { nctId: 'NCT30000002', title: 'Fabry disease registry' },
  ]);
  await publish(database);
  const [row] = await database.query<{ publication_id: string }>(
    `select publication_id from published_publication where title like '%kidney%'`,
  );
  publicationId = row!.publication_id;
});

afterAll(async () => {
  delete process.env['AI_SERVICE_URL'];
  await api?.close();
  await new Promise((resolve) => service?.close(resolve));
  await database?.drop();
});

const ask = (
  body: Record<string, unknown>,
  token = researcher.token,
): Promise<{ status: number; body: AskReply }> =>
  api.request<AskReply>('POST', '/ask', { token, body });

describe('database replies never call the answer service', () => {
  it('gives an overview with counts, a chart and records', async () => {
    const { status, body } = await ask({ question: 'Show me the data for Fabry disease' });
    expect(status).toBe(200);
    expect(body.outcome).toBe('answered');
    expect(body.stats).toEqual({
      publications: 2,
      studies: 2,
      recruiting: 1,
      latestPublicationYear: 2025,
    });
    expect(body.charts[0]!.title).toBe('Studies by status');
    expect(body.records).toHaveLength(4);
    expect(body.generated).toBe(false);
  });

  it('filters trials and keeps the disease for the follow-up', async () => {
    const first = await ask({ question: 'recruiting phase 3 trials', disease: 'fabry-disease' });
    expect(first.body.records.map((r) => r.identifier)).toEqual(['NCT30000001']);
    expect(first.body.links[0]!.href).toContain('status=RECRUITING');
    const next = await ask({
      question: 'and the completed ones?',
      conversationId: first.body.conversationId,
    });
    expect(next.body.records.map((r) => r.identifier)).toEqual(['NCT30000002']);
  });

  it('says so when nothing matches', async () => {
    const { body } = await ask({ question: 'Fabry papers since 2030' });
    expect(body.outcome).toBe('insufficient_evidence');
    expect(body.records).toEqual([]);
  });

  it('refuses advice, other diseases and unrelated questions', async () => {
    const before = asked.length;
    for (const [question, outcome] of [
      ['What dose should I take for Fabry disease?', 'refused_medical_advice'],
      ['Tell me about Parkinson disease', 'out_of_scope'],
      ['What is the weather today?', 'out_of_scope'],
      ['Which trials are there?', 'choose_disease'],
    ] as const) {
      const { body } = await ask({ question }, other.token);
      expect({ question, outcome: body.outcome }).toEqual({ question, outcome });
    }
    expect(asked.length).toBe(before);
  });
});

describe('research questions', () => {
  it('shows only sentences that cite a record, and stores the answer (PB-67)', async () => {
    const { body } = await ask({ question: 'What is known about Fabry kidney function?' });
    expect(body.outcome).toBe('answered');
    expect(body.generated).toBe(true);
    expect(body.claims).toEqual([{ text: 'Kidney function was followed.', citations: [1] }]);
    expect(Object.keys(asked.at(-1)!).sort()).toEqual([
      'dataset_version_id',
      'disease_slug',
      'question',
    ]);
    const stored = await database.query<{ model_name: string; cited: string }>(
      `select a.model_name, c.publication_id as cited
         from ai_question q join ai_answer a on a.question_id = q.id
         join ai_answer_claim cl on cl.answer_id = a.id
         join ai_claim_citation_publication c on c.claim_id = cl.id
        where q.conversation_id = $1 and q.dataset_version_id is not null`,
      [body.conversationId],
    );
    expect(stored).toEqual([{ model_name: 'test-model', cited: publicationId }]);
  });

  it('still shows records when the answer service fails (PB-69)', async () => {
    const { body } = await ask({ question: 'Why is Fabry broken?' });
    expect(body.outcome).toBe('records_only');
    expect(body.records.length).toBeGreaterThan(0);
  });

  it('keeps conversations private and validates input', async () => {
    const { body } = await ask({ question: 'Fabry disease' });
    const stolen = await ask(
      { question: 'trials', conversationId: body.conversationId },
      other.token,
    );
    expect(stolen.status).toBe(404);
    expect((await ask({ question: 'x'.repeat(501) })).status).toBe(400);
    expect((await api.request('POST', '/ask', { body: { question: 'trials' } })).status).toBe(401);
  });

  it('limits how fast one person can ask', async () => {
    const fast = await createUser(database, ['researcher']);
    const statuses: number[] = [];
    for (let i = 0; i < 21; i += 1) {
      statuses.push((await ask({ question: 'Fabry disease' }, fast.token)).status);
    }
    expect(statuses.filter((status) => status === 200)).toHaveLength(20);
    expect(statuses.at(-1)).toBe(429);
  });
});

describe('the schema change and the read-only role', () => {
  it('lets the AI role read published records and nothing else', async () => {
    const client = await database.pool.connect();
    try {
      await client.query('begin');
      await client.query('set local role resqyn_ai_reader');
      const read = await client.query('select count(*) from published_publication');
      expect(Number(read.rows[0].count)).toBeGreaterThan(0);
      for (const forbidden of [
        'select * from app_user',
        'select * from conversation',
        "update published_publication set title = 'x'",
      ]) {
        await client.query('savepoint attempt');
        await expect(client.query(forbidden)).rejects.toThrow(/permission denied/);
        await client.query('rollback to savepoint attempt');
      }
    } finally {
      await client.query('rollback');
      client.release();
    }
  });

  it('rolls back and applies again', async () => {
    await database.migrateDown(1);
    await database.migrateUp(1);
    const rows = await database.query(
      `select 1 from information_schema.columns
        where table_schema = 'resqyn' and table_name = 'ai_answer' and column_name = 'retrieved'`,
    );
    expect(rows).toHaveLength(1);
  });
});
