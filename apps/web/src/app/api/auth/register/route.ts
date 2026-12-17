import { registerSchema } from '@resqyn/shared';
import { API_V1 } from '@/lib/api-url';

/** Creates the account. It does not sign the person in: they continue to the sign-in page. */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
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
  const response = await fetch(`${API_V1}/auth/register`, {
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
  const payload: unknown = await response.json().catch(() => ({}));
  return Response.json(payload, { status: response.status });
}
