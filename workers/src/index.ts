import { Worker } from 'bullmq';
import { INGESTION_QUEUE } from '@resqyn/shared';
import { loadConfig, redisConnection } from './config.js';
import { createAdapter } from './import/adapters.js';
import { createSourceConnector } from './import/connector.js';
import { PgImportStore } from './persistence/pg-store.js';
import { createPool } from './persistence/pool.js';
import { createIngestionProcessor } from './processors/ingestion.js';

const config = loadConfig();

const log = (message: string): void => console.warn(message);
const pool = createPool(config.DATABASE_URL);
const store = new PgImportStore(pool, (message) => log(`[warn] ${message}`));

// One connector per approved source; POST /admin/imports enqueues jobs for them.
const processIngestionJob = createIngestionProcessor(
  (['europe_pmc', 'clinicaltrials_gov'] as const).map((source) =>
    createSourceConnector({ store, adapter: createAdapter(source, { log }), log }),
  ),
);

void store
  .failStaleRuns()
  .then((count) => count > 0 && log(`[workers] closed ${count} interrupted import run(s)`))
  .catch((error: Error) => log(`[warn] could not close interrupted runs: ${error.message}`));

const worker = new Worker(INGESTION_QUEUE, (job) => processIngestionJob(job.data), {
  connection: redisConnection(config.REDIS_URL),
  concurrency: config.INGESTION_CONCURRENCY,
});

worker.on('ready', () => console.warn(`[workers] listening on queue "${INGESTION_QUEUE}"`));
worker.on('failed', (job, error) =>
  console.error(`[workers] job ${job?.id} failed: ${error.message}`),
);
worker.on('error', (error) => console.error(`[workers] worker error: ${error.message}`));

async function shutdown(signal: string): Promise<void> {
  console.warn(`[workers] ${signal} received, finishing active jobs`);
  await worker.close();
  await pool.end();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
