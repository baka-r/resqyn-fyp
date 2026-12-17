import { cookies } from 'next/headers';
import { loginSchema } from '@resqyn/shared';
import { API_V1 } from '@/lib/api-url';
import { writeSessionCookies, type SessionTokens } from '@/lib/session';

/** Signs in through the API and stores the tokens in httpOnly cookies. */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        message: 'Validation failed',
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }
  const response = await fetch(`${API_V1}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(parsed.data),
    cache: 'no-store',
  }).catch(() => null);
  if (!response) {
    return Response.json(
      { message: 'The service is unavailable. Try again shortly.' },
      { status: 503 },
    );
  }
  const payload = (await response.json().catch(() => ({}))) as {
    tokens?: SessionTokens;
    user?: unknown;
    message?: string;
  };
  if (!response.ok || !payload.tokens) {
    return Response.json(payload, { status: response.status });
  }
  writeSessionCookies(await cookies(), payload.tokens);
  return Response.json({ user: payload.user });
}
