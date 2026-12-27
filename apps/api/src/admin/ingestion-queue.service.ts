import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
  type OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { INGESTION_QUEUE, type IngestionJob } from '@resqyn/shared';
import type { Env } from '../config/env.js';

/** How long a request waits for Redis before it is told the queue is unavailable. */
const QUEUE_TIMEOUT_MS = 5_000;

/** Puts import jobs on the BullMQ ingestion queue; the workers service does the work. */
@Injectable()
export class IngestionQueue implements OnModuleDestroy {
  private queue: Queue<IngestionJob> | undefined;
  private readonly logger = new Logger(IngestionQueue.name);

  constructor(@Inject(ConfigService) private readonly config: ConfigService<Env, true>) {}

  /**
   * One waiting or running import per source and disease: a second request is refused rather than
   * queued, so a double click cannot run the same import twice.
   */
  async enqueue(job: IngestionJob): Promise<string> {
    const key = `${job.source}-${job.diseaseSlug ?? 'all'}`;
    const added = await this.withTimeout(async () => {
      const queue = this.getQueue();
      if (await queue.getDeduplicationJobId(key)) {
        throw new ConflictException({
          message: 'This import is already waiting or running',
          code: 'import_already_queued',
        });
      }
      return queue.add('import', job, {
        attempts: 1,
        deduplication: { id: key },
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 100 },
      });
    });
    return String(added.id);
  }

  private async withTimeout<T>(work: () => Promise<T>): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    const unavailable = () =>
      new ServiceUnavailableException({
        message: 'The import queue is unavailable. Try again later.',
        code: 'queue_unavailable',
      });
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(unavailable()), QUEUE_TIMEOUT_MS);
    });
    try {
      return await Promise.race([work(), timeout]);
    } catch (error) {
      if (error instanceof ConflictException || error instanceof ServiceUnavailableException)
        throw error;
      this.logger.error(`Import queue error: ${(error as Error).message}`);
      throw unavailable();
    } finally {
      clearTimeout(timer);
    }
  }

  private getQueue(): Queue<IngestionJob> {
    if (!this.queue) {
      const redisUrl = this.config.get('REDIS_URL', { infer: true });
      if (!redisUrl) throw new Error('REDIS_URL is not configured');
      const url = new URL(redisUrl);
      this.queue = new Queue<IngestionJob>(INGESTION_QUEUE, {
        connection: {
          host: url.hostname,
          port: Number(url.port || 6379),
          username: url.username || undefined,
          password: url.password || undefined,
          tls: url.protocol === 'rediss:' ? {} : undefined,
          maxRetriesPerRequest: 1,
        },
      });
      this.queue.on('error', (error) => this.logger.warn(`Redis: ${error.message}`));
    }
    return this.queue;
  }

  async onModuleDestroy(): Promise<void> {
    await this.queue?.close();
  }
}
