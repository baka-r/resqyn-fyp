import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { CurrentUser } from '@resqyn/shared';
import { API_V1 } from './api-url';
import { ACCESS_COOKIE } from './session';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Server-side API call with the signed-in user's access token. proxy.ts renews expired tokens
 * before a page renders, so a 401 here means the session really ended: go to the sign-in page.
 */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const access = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!access) redirect('/sign-in');
  let response: Response;
  try {
    response = await fetch(`${API_V1}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${access}`, ...init.headers },
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(503, 'The service is unavailable. Try again shortly.');
  }
  if (response.status === 401) redirect('/sign-in');
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { message?: string; code?: string };
    throw new ApiError(
      response.status,
      body.message ?? `Request failed (${response.status})`,
      body.code,
    );
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

/** The signed-in user, fetched once per request. */
export const getCurrentUser = cache(() => api<CurrentUser>('/auth/me'));

export function query(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}
