import { z } from 'zod';
import { DATA_SOURCES, STUDY_PHASES, TEXT_LEVELS } from './constants';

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
  /** Disease the run is for; the connector searches its name and reviewed synonyms. */
  diseaseSlug: z.string().min(1).optional(),
  /** Upper limit of records to fetch in this run (the Sprint 1 import cap). */
  maxRecords: z.number().int().min(1).max(5000).optional(),
  requestedBy: z.string().uuid().optional(),
});
export type IngestionJob = z.infer<typeof ingestionJobSchema>;

export const INGESTION_QUEUE = 'ingestion';

// ---------------------------------------------------------------- authentication (PB-09)

/** GoTrue stores bcrypt hashes, which only use the first 72 bytes: longer passwords are refused. */
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 72;

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Enter your email address')
  .max(254)
  .email('Enter a valid email address');

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(PASSWORD_MAX_LENGTH, `Use at most ${PASSWORD_MAX_LENGTH} characters`);

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(100),
  email: emailSchema,
  password: passwordSchema,
  acceptPrivacy: z.literal(true, { error: 'Confirm that you have read the privacy notice' }),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, 'Enter your password')
    .max(PASSWORD_MAX_LENGTH * 4),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const refreshSchema = z.object({ refreshToken: z.string().min(1) });
export type RefreshInput = z.infer<typeof refreshSchema>;

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2, 'Enter your name').max(100),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: passwordSchema,
  })
  .refine((value) => value.newPassword !== value.currentPassword, {
    path: ['newPassword'],
    message: 'Choose a password that is different from the current one',
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

/** Tokens returned by the API after sign-in or refresh. The web app keeps them in httpOnly cookies. */
export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  /** Seconds until the access token expires. */
  expiresIn: number;
}

// ---------------------------------------------------------------- read API

export const listQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().max(200).optional(),
  disease: z.string().trim().max(100).optional(),
});

export const publicationListQuerySchema = listQuerySchema.extend({
  yearFrom: z.coerce.number().int().min(1900).max(2100).optional(),
  yearTo: z.coerce.number().int().min(1900).max(2100).optional(),
  textLevel: z.enum(TEXT_LEVELS).optional(),
  source: z.enum(DATA_SOURCES).optional(),
});
export type PublicationListQuery = z.infer<typeof publicationListQuerySchema>;

export const studyListQuerySchema = listQuerySchema.extend({
  phase: z.enum(STUDY_PHASES).optional(),
  status: z.string().trim().max(50).optional(),
  type: z.string().trim().max(50).optional(),
});
export type StudyListQuery = z.infer<typeof studyListQuerySchema>;

export const diseaseListQuerySchema = z.object({ q: z.string().trim().max(200).optional() });

// ---------------------------------------------------------------- admin

export const startImportSchema = z.object({
  source: z.enum(DATA_SOURCES),
  /** Disease to import for; omitted means every approved pilot disease. */
  diseaseSlug: z.string().trim().min(1).max(100).optional(),
});
export type StartImportInput = z.infer<typeof startImportSchema>;

export const reviewLinkSchema = z.object({ decision: z.enum(['approved', 'rejected']) });
export type ReviewLinkInput = z.infer<typeof reviewLinkSchema>;

export const noteSchema = z.object({ body: z.string().trim().min(1).max(5000) });
export type NoteInput = z.infer<typeof noteSchema>;
