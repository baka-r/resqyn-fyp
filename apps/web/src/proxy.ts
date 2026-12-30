import { NextResponse, type NextRequest } from 'next/server';
import { API_V1 } from '@/lib/api-url';
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  isExpired,
  writeSessionCookies,
  type SessionTokens,
} from '@/lib/session';

/** Pages a signed-out visitor may open. */
const PUBLIC_PATHS = ['/sign-in', '/register', '/forgot-password'];

function isPublic(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

async function refresh(refreshToken: string): Promise<SessionTokens | null> {
  try {
    const response = await fetch(`${API_V1}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      signal: AbortSignal.timeout(8000),
    });
    return response.ok ? ((await response.json()) as SessionTokens) : null;
  } catch {
    return null;
  }
}

/**
 * Optimistic session check (Next.js 16 "proxy", the former middleware): sends visitors without a
 * session to /sign-in and silently renews an expired access token with the refresh token. Every
 * API call still verifies the token itself, so this is not the security boundary.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const access = request.cookies.get(ACCESS_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  const hasValidAccess = !isExpired(access);

  if (isPublic(pathname)) {
    if (hasValidAccess) return NextResponse.redirect(new URL('/discover', request.url));
    return NextResponse.next();
  }

  if (hasValidAccess) return NextResponse.next();

  if (refreshToken) {
    const tokens = await refresh(refreshToken);
    if (tokens) {
      // Pass the new tokens on to this very request and store them in the browser.
      const headers = new Headers(request.headers);
      const jar = request.cookies
        .getAll()
        .filter((cookie) => cookie.name !== ACCESS_COOKIE && cookie.name !== REFRESH_COOKIE)
        .map((cookie) => `${cookie.name}=${cookie.value}`);
      jar.push(
        `${ACCESS_COOKIE}=${tokens.accessToken}`,
        `${REFRESH_COOKIE}=${tokens.refreshToken}`,
      );
      headers.set('cookie', jar.join('; '));
      const response = NextResponse.next({ request: { headers } });
      writeSessionCookies(response.cookies, tokens);
      return response;
    }
  }

  if (pathname.startsWith('/api/')) {
    return Response.json({ message: 'Sign in required', code: 'unauthenticated' }, { status: 401 });
  }
  const target = new URL('/sign-in', request.url);
  if (pathname !== '/') target.searchParams.set('next', `${pathname}${search}`);
  const response = NextResponse.redirect(target);
  response.cookies.delete(ACCESS_COOKIE);
  response.cookies.delete(REFRESH_COOKIE);
  return response;
}

export const config = {
  // Everything except static files, the health check and the sign-in/out endpoints.
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|images/|health|api/auth/).*)',
  ],
};
