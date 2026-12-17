import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { INGESTION_QUEUE, type IngestionJob } from '@resqyn/shared';
import type { Env } from '../config/env.js';

/** Puts import jobs on the BullMQ ingestion queue; the workers service does the work. */
@Injectable()
export class IngestionQueue implements OnModuleDestroy {
  private queue: Queue<IngestionJob> | undefined;

  constructor(@Inject(ConfigService) private readonly config: ConfigService<Env, true>) {}

  async enqueue(job: IngestionJob): Promise<string> {
    const added = await this.getQueue().add('import', job, {
      attempts: 1,
      removeOnComplete: { count: 100 },
      removeOnFail: { count: 100 },
    });
    return String(added.id);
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
        },
      });
    }
    return this.queue;
  }

  async onModuleDestroy(): Promise<void> {
    await this.queue?.close();
  }
}
