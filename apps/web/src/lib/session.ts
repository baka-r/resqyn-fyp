/**
 * Session cookies. The access and refresh tokens live in httpOnly, SameSite=Lax cookies: the
 * browser's JavaScript never sees them. See docs/adr/0002-auth-supabase-gotrue.md.
 */
export const ACCESS_COOKIE = 'rq_access';
export const REFRESH_COOKIE = 'rq_refresh';

/** Refresh tokens are rotated on every use; the cookie only needs to outlive an idle week. */
const REFRESH_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface CookieWriter {
  set(name: string, value: string, options: CookieOptions): unknown;
}

export interface CookieOptions {
  httpOnly: boolean;
  secure: boolean;
  sameSite: 'lax';
  path: string;
  maxAge: number;
}

export function cookiesSecure(): boolean {
  return process.env.COOKIE_SECURE === 'true';
}

export function writeSessionCookies(jar: CookieWriter, tokens: SessionTokens): void {
  const base = { httpOnly: true, secure: cookiesSecure(), sameSite: 'lax', path: '/' } as const;
  jar.set(ACCESS_COOKIE, tokens.accessToken, { ...base, maxAge: Math.max(1, tokens.expiresIn) });
  jar.set(REFRESH_COOKIE, tokens.refreshToken, { ...base, maxAge: REFRESH_MAX_AGE_SECONDS });
}

export function clearSessionCookies(jar: CookieWriter): void {
  const base = {
    httpOnly: true,
    secure: cookiesSecure(),
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  } as const;
  jar.set(ACCESS_COOKIE, '', base);
  jar.set(REFRESH_COOKIE, '', base);
}

/** Reads the expiry (seconds since epoch) of a JWT without verifying it. Only for UX decisions. */
export function tokenExpiry(token: string): number | null {
  const payload = token.split('.')[1];
  if (!payload) return null;
  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const exp = (JSON.parse(json) as { exp?: unknown }).exp;
    return typeof exp === 'number' ? exp : null;
  } catch {
    return null;
  }
}

/** True when the token is missing, malformed or expires within the next few seconds. */
export function isExpired(token: string | undefined, now = Date.now(), skewSeconds = 5): boolean {
  if (!token) return true;
  const exp = tokenExpiry(token);
  return exp === null || exp - skewSeconds <= now / 1000;
}
