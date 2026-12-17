import { cookies } from 'next/headers';
import { API_V1 } from '@/lib/api-url';
import { ACCESS_COOKIE } from '@/lib/session';

/**
 * Backend-for-frontend: client components call /api/backend/<path> and this handler forwards the
 * request to the API with the access token taken from the httpOnly cookie. Sign-in, registration
 * and sign-out have their own handlers, so /auth/* is not forwarded.
 */
async function forward(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  if (path[0] === 'auth') return Response.json({ message: 'Not found' }, { status: 404 });

  const access = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!access)
    return Response.json({ message: 'Sign in required', code: 'unauthenticated' }, { status: 401 });

  const url = new URL(request.url);
  const target = `${API_V1}/${path.map(encodeURIComponent).join('/')}${url.search}`;
  const hasBody = !['GET', 'HEAD', 'DELETE'].includes(request.method);
  const upstream = await fetch(target, {
    method: request.method,
    headers: {
      Authorization: `Bearer ${access}`,
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
    },
    body: hasBody ? await request.text() : undefined,
    cache: 'no-store',
  }).catch(() => null);
  if (!upstream) return Response.json({ message: 'The service is unavailable.' }, { status: 503 });

  return new Response(upstream.status === 204 ? null : upstream.body, {
    status: upstream.status,
    headers: { 'Content-Type': upstream.headers.get('Content-Type') ?? 'application/json' },
  });
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
