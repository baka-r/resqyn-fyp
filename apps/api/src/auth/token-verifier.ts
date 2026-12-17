import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { errors, jwtVerify } from 'jose';
import type { Env } from '../config/env.js';

export interface VerifiedToken {
  authUserId: string;
  email: string;
  sessionId: string;
}

export type TokenFailure = 'expired' | 'invalid';

export class TokenError extends Error {
  constructor(readonly reason: TokenFailure) {
    super(reason === 'expired' ? 'Access token expired' : 'Invalid access token');
    this.name = 'TokenError';
  }
}

/** Verifies GoTrue access tokens locally: HS256 signature, expiry and audience. */
@Injectable()
export class TokenVerifier {
  private readonly secret: Uint8Array;

  constructor(@Inject(ConfigService) config: ConfigService<Env, true>) {
    const secret = config.get('GOTRUE_JWT_SECRET', { infer: true });
    if (!secret) throw new Error('GOTRUE_JWT_SECRET is required to verify access tokens');
    this.secret = new TextEncoder().encode(secret);
  }

  async verify(token: string): Promise<VerifiedToken> {
    try {
      const { payload } = await jwtVerify(token, this.secret, {
        algorithms: ['HS256'],
        audience: 'authenticated',
      });
      const sessionId = payload['session_id'];
      const email = payload['email'];
      if (!payload.sub || typeof sessionId !== 'string' || typeof email !== 'string') {
        throw new TokenError('invalid');
      }
      return { authUserId: payload.sub, email, sessionId };
    } catch (error) {
      if (error instanceof TokenError) throw error;
      if (error instanceof errors.JWTExpired) throw new TokenError('expired');
      throw new TokenError('invalid');
    }
  }
}
