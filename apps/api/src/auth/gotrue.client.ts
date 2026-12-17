import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SignJWT } from 'jose';
import type { Env } from '../config/env.js';

export interface GoTrueUser {
  id: string;
  email: string;
  user_metadata?: { display_name?: string } & Record<string, unknown>;
}

export interface GoTrueSession {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: GoTrueUser;
}

/** An error response from GoTrue, with its stable machine-readable code. */
export class GoTrueError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'GoTrueError';
  }
}

/**
 * HTTP client for GoTrue (self-hosted Supabase Auth). Only the calls Resqyn needs: sign up,
 * password and refresh-token grants, logout, user update and admin delete.
 */
@Injectable()
export class GoTrueClient {
  private readonly baseUrl: string;
  private readonly secret: Uint8Array;

  constructor(@Inject(ConfigService) config: ConfigService<Env, true>) {
    this.baseUrl = config.get('GOTRUE_URL', { infer: true }).replace(/\/$/, '');
    const secret = config.get('GOTRUE_JWT_SECRET', { infer: true });
    this.secret = new TextEncoder().encode(secret ?? '');
  }

  signUp(
    email: string,
    password: string,
    displayName: string,
  ): Promise<GoTrueSession | GoTrueUser> {
    return this.request('/signup', { email, password, data: { display_name: displayName } });
  }

  signInWithPassword(email: string, password: string): Promise<GoTrueSession> {
    return this.request('/token?grant_type=password', { email, password });
  }

  refresh(refreshToken: string): Promise<GoTrueSession> {
    return this.request('/token?grant_type=refresh_token', { refresh_token: refreshToken });
  }

  /** Ends the session the access token belongs to; its refresh token stops working. */
  async logout(accessToken: string): Promise<void> {
    await this.request('/logout?scope=local', undefined, { token: accessToken });
  }

  updateUser(accessToken: string, attributes: Record<string, unknown>): Promise<GoTrueUser> {
    return this.request('/user', attributes, { token: accessToken, method: 'PUT' });
  }

  async deleteUser(authUserId: string): Promise<void> {
    const token = await new SignJWT({ role: 'service_role' })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setAudience('authenticated')
      .setIssuedAt()
      .setExpirationTime('1m')
      .sign(this.secret);
    await this.request(`/admin/users/${authUserId}`, undefined, { token, method: 'DELETE' });
  }

  private async request<T>(
    path: string,
    body?: unknown,
    options: { token?: string; method?: string } = {},
  ): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: options.method ?? 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    const text = await response.text();
    const payload: unknown = text ? safeJson(text) : null;
    if (!response.ok) {
      const error = (payload ?? {}) as {
        error_code?: string;
        code?: string | number;
        msg?: string;
        message?: string;
      };
      throw new GoTrueError(
        response.status,
        error.error_code ?? String(error.code ?? 'unknown'),
        error.msg ?? error.message ?? `GoTrue responded with HTTP ${response.status}`,
      );
    }
    return payload as T;
  }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
