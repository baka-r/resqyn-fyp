import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import type { Env } from '../config/env.js';

const answerSchema = z.object({
  outcome: z.enum(['answered', 'insufficient_evidence', 'refused_medical_advice', 'records_only']),
  claims: z.array(z.object({ text: z.string(), sources: z.array(z.number().int()) })),
  records: z.array(
    z.object({
      ref: z.number().int(),
      type: z.enum(['publication', 'study']),
      id: z.guid(),
    }),
  ),
  model: z.string().nullable(),
  prompt_version: z.string(),
});
export type ServiceAnswer = z.infer<typeof answerSchema>;

export interface ServiceQuestion {
  question: string;
  diseaseSlug: string;
  datasetVersionId: string;
}

/** The answer service on the private network. No user identity is sent to it. */
@Injectable()
export class AiClient {
  private readonly logger = new Logger(AiClient.name);
  private readonly url: string | undefined;

  constructor(@Inject(ConfigService) config: ConfigService<Env, true>) {
    this.url = config.get('AI_SERVICE_URL', { infer: true });
  }

  /** Null when the service is not configured or cannot answer; the caller then lists records. */
  async answer(input: ServiceQuestion): Promise<ServiceAnswer | null> {
    if (!this.url) return null;
    try {
      const response = await fetch(new URL('/answer', this.url), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: input.question,
          disease_slug: input.diseaseSlug,
          dataset_version_id: input.datasetVersionId,
        }),
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) throw new Error(`status ${response.status}`);
      return answerSchema.parse(await response.json());
    } catch (error) {
      this.logger.warn(`answer service unavailable: ${(error as Error).message}`);
      return null;
    }
  }
}
