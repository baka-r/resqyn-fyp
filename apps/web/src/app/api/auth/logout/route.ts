import { cookies } from 'next/headers';
import { API_V1 } from '@/lib/api-url';
import { ACCESS_COOKIE, clearSessionCookies } from '@/lib/session';

/** Ends the session in GoTrue (so the tokens stop working at once) and clears the cookies. */
export async function POST() {
  const jar = await cookies();
  const access = jar.get(ACCESS_COOKIE)?.value;
  if (access) {
    await fetch(`${API_V1}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${access}` },
      cache: 'no-store',
    }).catch(() => undefined);
  }
  clearSessionCookies(jar);
  return new Response(null, { status: 204 });
}
