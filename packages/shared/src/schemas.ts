import { z } from 'zod';
import { DATA_SOURCES, STUDY_PHASES, STUDY_STATUSES, STUDY_TYPES, TEXT_LEVELS } from './constants';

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
  page: z.coerce.number().int().min(1).max(100_000).default(1),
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

/** A published dataset version label: v1, v2, ... */
export const datasetVersionSchema = z.string().regex(/^v\d{1,6}$/, 'Unknown dataset version');

const yearSchema = z.coerce.number().int().min(1900).max(2100);

const listQueryShape = {
  ...paginationQuerySchema.shape,
  q: z.string().trim().max(200).optional(),
  disease: z
    .string()
    .trim()
    .max(100)
    .regex(/^[a-z0-9-]+$/, 'Unknown disease')
    .optional(),
  /** The version the visitor is browsing; refused once a newer one has been published. */
  version: datasetVersionSchema.optional(),
  yearFrom: yearSchema.optional(),
  yearTo: yearSchema.optional(),
};

function checkYearRange(
  value: { yearFrom?: number | undefined; yearTo?: number | undefined },
  ctx: z.RefinementCtx,
): void {
  if (value.yearFrom && value.yearTo && value.yearFrom > value.yearTo) {
    ctx.addIssue({
      code: 'custom',
      path: ['yearTo'],
      message: 'The end year is before the start year',
    });
  }
}

/** Unknown parameters are refused, so a mistyped or unsupported filter never passes silently. */
export const publicationListQuerySchema = z
  .strictObject({
    ...listQueryShape,
    textLevel: z.enum(TEXT_LEVELS).optional(),
    source: z.enum(DATA_SOURCES).optional(),
  })
  .superRefine(checkYearRange);
export type PublicationListQuery = z.infer<typeof publicationListQuerySchema>;

export const studyListQuerySchema = z
  .strictObject({
    ...listQueryShape,
    phase: z.enum(STUDY_PHASES).optional(),
    status: z.enum(STUDY_STATUSES).optional(),
    type: z.enum(STUDY_TYPES).optional(),
  })
  .superRefine(checkYearRange);
export type StudyListQuery = z.infer<typeof studyListQuerySchema>;

export const diseaseListQuerySchema = z.object({ q: z.string().trim().max(200).optional() });

/** A record page keeps the disease and dataset version the visitor came from. */
export const detailQuerySchema = z.strictObject({
  version: datasetVersionSchema.optional(),
  disease: listQueryShape.disease,
});
export type DetailQuery = z.infer<typeof detailQuerySchema>;

export const recordIdSchema = z.guid('Invalid record identifier');

export const EVIDENCE_TYPES = ['publication', 'study'] as const;
export const evidenceTypeSchema = z.enum(EVIDENCE_TYPES, { error: 'Unknown record type' });
export type EvidenceType = z.infer<typeof evidenceTypeSchema>;

// ---------------------------------------------------------------- admin

export const startImportSchema = z.object({
  source: z.enum(DATA_SOURCES),
  /** Disease to import for; omitted means every approved pilot disease. */
  diseaseSlug: z.string().trim().min(1).max(100).optional(),
});
export type StartImportInput = z.infer<typeof startImportSchema>;

export const LINK_DECISION_STATES = ['pending', 'approved', 'rejected'] as const;

export const reviewLinkSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  /**
   * The state the reviewer saw. The decision is refused when the link has moved on since, so two
   * administrators cannot silently overwrite each other.
   */
  expected: z.enum(LINK_DECISION_STATES).default('pending'),
});
export type ReviewLinkInput = z.infer<typeof reviewLinkSchema>;

export const linkListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['pending', 'reviewed']).default('pending'),
});
export type LinkListQuery = z.infer<typeof linkListQuerySchema>;

export const publishDatasetSchema = z.object({ note: z.string().trim().max(500).optional() });
export type PublishDatasetInput = z.infer<typeof publishDatasetSchema>;

export const noteSchema = z.object({ body: z.string().trim().min(1).max(5000) });
export type NoteInput = z.infer<typeof noteSchema>;

export const ASK_QUESTION_MAX_LENGTH = 500;

export const askSchema = z.strictObject({
  question: z
    .string()
    .trim()
    .min(1, 'Type a question')
    .max(ASK_QUESTION_MAX_LENGTH, 'Keep the question under 500 characters'),
  disease: z
    .string()
    .regex(/^[a-z0-9-]{1,80}$/, 'Unknown disease')
    .optional(),
  conversationId: z.guid('Invalid conversation').optional(),
});
export type AskInput = z.infer<typeof askSchema>;
