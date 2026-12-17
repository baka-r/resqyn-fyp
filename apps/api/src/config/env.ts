import { z } from 'zod';

/** Environment variables the API reads. Startup fails fast when one is missing or malformed. */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3000')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  DATABASE_URL: z.string().url().optional(),
  REDIS_URL: z.string().url().optional(),
  AI_SERVICE_URL: z.string().url().optional(),
  /** Self-hosted Supabase Auth (GoTrue), see docs/adr/0002-auth-supabase-gotrue.md. */
  GOTRUE_URL: z.string().url().default('http://localhost:9999'),
  /** Shared secret GoTrue signs access tokens with; the API verifies them locally (HS256). */
  GOTRUE_JWT_SECRET: z.string().min(32, 'must be at least 32 characters').optional(),
  APP_VERSION: z.string().default('0.0.0'),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${problems}`);
  }
  return result.data;
}
