import { z } from 'zod';
import { DATA_SOURCES } from './constants';

/** Response of every service's health endpoint. */
export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.string().min(1),
  version: z.string().min(1),
  time: z.string().datetime(),
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;

/** Standard pagination query accepted by list endpoints. */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

/** Payload of a job on the ingestion queue. */
export const ingestionJobSchema = z.object({
  source: z.enum(DATA_SOURCES),
  query: z.string().min(1),
  windowStart: z.string().date().optional(),
  windowEnd: z.string().date().optional(),
  requestedBy: z.string().uuid().optional(),
});
export type IngestionJob = z.infer<typeof ingestionJobSchema>;

export const INGESTION_QUEUE = 'ingestion';
