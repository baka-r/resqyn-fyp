import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import type { AuthenticatedUser } from './auth.types.js';
import { GoTrueError, type GoTrueClient, type GoTrueSession } from './gotrue.client.js';
import type { UserRecord, UsersRepository } from './users.repository.js';

const session: GoTrueSession = {
  access_token: 'access',
  refresh_token: 'refresh',
  expires_in: 900,
  user: { id: 'auth-1', email: 'a@uni.edu', user_metadata: { display_name: 'Ada' } },
};
const record: UserRecord = {
  id: 'user-1',
  authUserId: 'auth-1',
  email: 'a@uni.edu',
  displayName: 'Ada',
  isActive: true,
  roles: ['researcher'],
};
const signedIn: AuthenticatedUser = {
  id: 'user-1',
  authUserId: 'auth-1',
  email: 'a@uni.edu',
  displayName: 'Ada',
  roles: ['researcher'],
  sessionId: 's-1',
  accessToken: 'access',
};

function build(gotrue: Partial<Record<keyof GoTrueClient, unknown>>, user: UserRecord = record) {
  const users = {
    ensureForAuthUser: async () => user,
    updateDisplayName: async () => undefined,
    softDelete: async () => undefined,
  } as unknown as UsersRepository;
  return { service: new AuthService(gotrue as unknown as GoTrueClient, users), users };
}

const fail = (status: number, code: string) => async () => {
  throw new GoTrueError(status, code, code);
};

describe('AuthService.register', () => {
  it('creates the account and returns the user without any token', async () => {
    const { service } = build({ signUp: async () => session });
    const result = await service.register({
      fullName: 'Ada',
      email: 'a@uni.edu',
      password: 'a-long-enough-pass',
      acceptPrivacy: true,
    });
    expect(result).toEqual({
      id: 'user-1',
      email: 'a@uni.edu',
      displayName: 'Ada',
      roles: ['researcher'],
    });
    expect(JSON.stringify(result)).not.toContain('access');
  });

  it('reports a duplicate e-mail as a conflict', async () => {
    const { service } = build({ signUp: fail(422, 'user_already_exists') });
    await expect(
      service.register({
        fullName: 'Ada',
        email: 'a@uni.edu',
        password: 'a-long-enough-pass',
        acceptPrivacy: true,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('maps a weak password from GoTrue to a field error', async () => {
    const { service } = build({ signUp: fail(422, 'weak_password') });
    await expect(
      service.register({
        fullName: 'Ada',
        email: 'a@uni.edu',
        password: 'a-long-enough-pass',
        acceptPrivacy: true,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('AuthService.login', () => {
  it('returns tokens and the user for correct credentials', async () => {
    const { service } = build({ signInWithPassword: async () => session });
    const result = await service.login({ email: 'a@uni.edu', password: 'right-password-1' });
    expect(result.tokens).toEqual({
      accessToken: 'access',
      refreshToken: 'refresh',
      expiresIn: 900,
    });
    expect(result.user.roles).toEqual(['researcher']);
  });

  it('rejects a wrong password with one generic message', async () => {
    const { service } = build({ signInWithPassword: fail(400, 'invalid_credentials') });
    await expect(
      service.login({ email: 'a@uni.edu', password: 'wrong-password-1' }),
    ).rejects.toMatchObject({
      response: { message: 'Invalid email or password' },
    });
  });

  it('rejects a deactivated account even with the right password', async () => {
    const { service } = build(
      { signInWithPassword: async () => session },
      { ...record, isActive: false },
    );
    await expect(
      service.login({ email: 'a@uni.edu', password: 'right-password-1' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

describe('AuthService.refresh and logout', () => {
  it('rejects a revoked or reused refresh token', async () => {
    const { service } = build({ refresh: fail(400, 'refresh_token_not_found') });
    await expect(service.refresh('old')).rejects.toMatchObject({
      response: { code: 'refresh_failed' },
    });
  });

  it('logout ends the GoTrue session with the access token', async () => {
    const logout = vi.fn(async () => undefined);
    const { service } = build({ logout });
    await service.logout(signedIn);
    expect(logout).toHaveBeenCalledWith('access');
  });

  it('logout is harmless when the session is already gone', async () => {
    const { service } = build({ logout: fail(401, 'session_not_found') });
    await expect(service.logout(signedIn)).resolves.toBeUndefined();
  });
});

describe('AuthService.changePassword', () => {
  it('refuses when the current password is wrong', async () => {
    const updateUser = vi.fn();
    const { service } = build({ signInWithPassword: fail(400, 'invalid_credentials'), updateUser });
    await expect(
      service.changePassword(signedIn, {
        currentPassword: 'wrong-password-1',
        newPassword: 'brand-new-password',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('sets the new password when the current one is right', async () => {
    const updateUser = vi.fn(async () => ({}));
    const { service } = build({ signInWithPassword: async () => session, updateUser });
    await service.changePassword(signedIn, {
      currentPassword: 'right-password-1',
      newPassword: 'brand-new-password',
    });
    expect(updateUser).toHaveBeenCalledWith('access', { password: 'brand-new-password' });
  });
});
