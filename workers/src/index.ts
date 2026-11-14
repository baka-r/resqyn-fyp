import { Worker } from 'bullmq';
import { INGESTION_QUEUE } from '@resqyn/shared';
import { loadConfig, redisConnection } from './config.js';
import { createIngestionProcessor } from './processors/ingestion.js';

const config = loadConfig();

// Connectors are registered here as they are implemented (Europe PMC, ClinicalTrials.gov).
const processIngestionJob = createIngestionProcessor([]);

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
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
