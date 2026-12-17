import type { ExecutionContext } from '@nestjs/common';
import { UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from './auth.guard.js';
import type { AuthenticatedRequest } from './auth.types.js';
import { IS_PUBLIC } from './decorators.js';
import { TokenError, type TokenVerifier } from './token-verifier.js';
import type { UserRecord, UsersRepository } from './users.repository.js';

const user: UserRecord = {
  id: 'user-1',
  authUserId: 'auth-1',
  email: 'a@uni.edu',
  displayName: 'Ada',
  isActive: true,
  roles: ['researcher'],
};

function context(request: AuthenticatedRequest, isPublic = false) {
  const handler = () => undefined;
  if (isPublic) Reflect.defineMetadata(IS_PUBLIC, true, handler);
  return {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

function build(
  overrides: { verify?: () => Promise<unknown>; session?: boolean; found?: UserRecord | null } = {},
) {
  const tokens = {
    verify:
      overrides.verify ??
      (async () => ({ authUserId: 'auth-1', email: 'a@uni.edu', sessionId: 's-1' })),
  } as unknown as TokenVerifier;
  const users = {
    sessionExists: async () => overrides.session ?? true,
    findByAuthUserId: async () => (overrides.found === undefined ? user : overrides.found),
  } as unknown as UsersRepository;
  return new AuthGuard(new Reflector(), tokens, users);
}

const bearer = (token: string): AuthenticatedRequest => ({
  headers: { authorization: `Bearer ${token}` },
});

describe('AuthGuard', () => {
  it('lets public routes through without a token', async () => {
    await expect(build().canActivate(context({ headers: {} }, true))).resolves.toBe(true);
  });

  it('rejects a request without a token', async () => {
    await expect(build().canActivate(context({ headers: {} }))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('attaches the user for a valid token', async () => {
    const request = bearer('good');
    await expect(build().canActivate(context(request))).resolves.toBe(true);
    expect(request.user).toMatchObject({
      id: 'user-1',
      email: 'a@uni.edu',
      roles: ['researcher'],
      sessionId: 's-1',
    });
  });

  it('reports an expired token with the token_expired code', async () => {
    const guard = build({
      verify: async () => {
        throw new TokenError('expired');
      },
    });
    await expect(guard.canActivate(context(bearer('old')))).rejects.toMatchObject({
      response: { code: 'token_expired' },
    });
  });

  it('rejects a token whose GoTrue session was ended by logout', async () => {
    await expect(build({ session: false }).canActivate(context(bearer('x')))).rejects.toMatchObject(
      {
        response: { code: 'session_ended' },
      },
    );
  });

  it('rejects a deactivated or unknown account', async () => {
    await expect(
      build({ found: { ...user, isActive: false } }).canActivate(context(bearer('x'))),
    ).rejects.toMatchObject({
      response: { code: 'account_inactive' },
    });
    await expect(build({ found: null }).canActivate(context(bearer('x')))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
