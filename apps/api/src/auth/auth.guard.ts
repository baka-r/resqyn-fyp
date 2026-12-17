import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from './auth.types.js';
import { IS_PUBLIC } from './decorators.js';
import { TokenError, TokenVerifier } from './token-verifier.js';
import { UsersRepository } from './users.repository.js';

/**
 * Global guard: every route needs a valid GoTrue access token unless it is marked @Public().
 * Besides the signature and expiry it checks that the GoTrue session still exists (so logging
 * out ends the session immediately) and that the account is active.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(TokenVerifier) private readonly tokens: TokenVerifier,
    @Inject(UsersRepository) private readonly users: UsersRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers['authorization'];
    const value = Array.isArray(header) ? header[0] : header;
    const match = value?.match(/^Bearer (.+)$/i);
    if (!match?.[1])
      throw new UnauthorizedException({ message: 'Sign in required', code: 'unauthenticated' });
    const accessToken = match[1];

    let verified;
    try {
      verified = await this.tokens.verify(accessToken);
    } catch (error) {
      if (error instanceof TokenError) {
        throw new UnauthorizedException({
          message: error.reason === 'expired' ? 'Session expired' : 'Invalid session',
          code: error.reason === 'expired' ? 'token_expired' : 'token_invalid',
        });
      }
      throw error;
    }

    if (!(await this.users.sessionExists(verified.sessionId))) {
      throw new UnauthorizedException({ message: 'Session ended', code: 'session_ended' });
    }
    const user = await this.users.findByAuthUserId(verified.authUserId);
    if (!user?.isActive) {
      throw new UnauthorizedException({ message: 'Account unavailable', code: 'account_inactive' });
    }

    request.user = {
      id: user.id,
      authUserId: user.authUserId,
      email: user.email,
      displayName: user.displayName,
      roles: user.roles,
      sessionId: verified.sessionId,
      accessToken,
    };
    return true;
  }
}
