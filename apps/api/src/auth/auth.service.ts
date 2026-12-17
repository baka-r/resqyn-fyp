import {
  BadRequestException,
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type {
  ChangePasswordInput,
  CurrentUser,
  LoginInput,
  RegisterInput,
  SessionTokens,
} from '@resqyn/shared';
import type { AuthenticatedUser } from './auth.types.js';
import { GoTrueClient, GoTrueError, type GoTrueSession, type GoTrueUser } from './gotrue.client.js';
import { UsersRepository, type UserRecord } from './users.repository.js';

const INVALID_CREDENTIALS = { message: 'Invalid email or password', code: 'invalid_credentials' };

function toCurrentUser(user: UserRecord): CurrentUser {
  return { id: user.id, email: user.email, displayName: user.displayName, roles: user.roles };
}

function toTokens(session: GoTrueSession): SessionTokens {
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresIn: session.expires_in,
  };
}

/** Registration, sign-in, token refresh and sign-out on top of GoTrue (see ADR 0002). */
@Injectable()
export class AuthService {
  constructor(
    @Inject(GoTrueClient) private readonly gotrue: GoTrueClient,
    @Inject(UsersRepository) private readonly users: UsersRepository,
  ) {}

  async register(input: RegisterInput): Promise<CurrentUser> {
    let result: GoTrueSession | GoTrueUser;
    try {
      result = await this.gotrue.signUp(input.email, input.password, input.fullName);
    } catch (error) {
      throw this.translate(error);
    }
    const authUser = 'user' in result ? result.user : result;
    const user = await this.users.ensureForAuthUser({
      authUserId: authUser.id,
      email: input.email,
      displayName: input.fullName,
    });
    return toCurrentUser(user);
  }

  async login(input: LoginInput): Promise<{ tokens: SessionTokens; user: CurrentUser }> {
    let session: GoTrueSession;
    try {
      session = await this.gotrue.signInWithPassword(input.email, input.password);
    } catch (error) {
      throw this.translate(error);
    }
    const user = await this.users.ensureForAuthUser({
      authUserId: session.user.id,
      email: session.user.email,
      displayName: session.user.user_metadata?.display_name ?? null,
    });
    if (!user.isActive) throw new UnauthorizedException(INVALID_CREDENTIALS);
    return { tokens: toTokens(session), user: toCurrentUser(user) };
  }

  async refresh(refreshToken: string): Promise<SessionTokens> {
    try {
      return toTokens(await this.gotrue.refresh(refreshToken));
    } catch (error) {
      if (
        error instanceof GoTrueError &&
        error.status >= 400 &&
        error.status < 500 &&
        error.status !== 429
      ) {
        throw new UnauthorizedException({ message: 'Session expired', code: 'refresh_failed' });
      }
      throw this.translate(error);
    }
  }

  async logout(user: AuthenticatedUser): Promise<void> {
    try {
      await this.gotrue.logout(user.accessToken);
    } catch (error) {
      // The session is already gone: nothing is left to end.
      if (
        error instanceof GoTrueError &&
        (error.status === 401 || error.status === 403 || error.status === 404)
      ) {
        return;
      }
      throw this.translate(error);
    }
  }

  async updateProfile(user: AuthenticatedUser, displayName: string): Promise<CurrentUser> {
    await this.users.updateDisplayName(user.id, displayName);
    try {
      await this.gotrue.updateUser(user.accessToken, { data: { display_name: displayName } });
    } catch (error) {
      throw this.translate(error);
    }
    return { id: user.id, email: user.email, displayName, roles: user.roles };
  }

  async changePassword(user: AuthenticatedUser, input: ChangePasswordInput): Promise<void> {
    try {
      // Prove the current password first; the new session this creates is not used.
      await this.gotrue.signInWithPassword(user.email, input.currentPassword);
    } catch (error) {
      if (error instanceof GoTrueError && error.status === 400) {
        throw new BadRequestException({
          message: 'Validation failed',
          issues: [{ path: 'currentPassword', message: 'The current password is not correct' }],
        });
      }
      throw this.translate(error);
    }
    try {
      await this.gotrue.updateUser(user.accessToken, { password: input.newPassword });
    } catch (error) {
      throw this.translate(error);
    }
  }

  async deleteAccount(user: AuthenticatedUser): Promise<void> {
    await this.users.softDelete(user.id);
    try {
      await this.gotrue.deleteUser(user.authUserId);
    } catch (error) {
      throw this.translate(error);
    }
  }

  /** Maps a GoTrue failure to an HTTP error the web app can show. Never leaks GoTrue internals. */
  private translate(error: unknown): Error {
    if (!(error instanceof GoTrueError))
      return error instanceof Error ? error : new Error(String(error));
    switch (error.code) {
      case 'invalid_credentials':
        return new UnauthorizedException(INVALID_CREDENTIALS);
      case 'user_already_exists':
      case 'email_exists':
        return new ConflictException({
          message: 'An account with this email already exists',
          code: 'email_exists',
        });
      case 'weak_password':
        return new BadRequestException({
          message: 'Validation failed',
          issues: [{ path: 'password', message: 'This password is too weak' }],
        });
      case 'same_password':
        return new BadRequestException({
          message: 'Validation failed',
          issues: [
            {
              path: 'newPassword',
              message: 'Choose a password that is different from the current one',
            },
          ],
        });
      case 'over_request_rate_limit':
      case 'over_email_send_rate_limit':
        return new HttpException(
          { message: 'Too many attempts, try again later', code: 'rate_limited' },
          429,
        );
      default:
        if (error.status === 429) {
          return new HttpException(
            { message: 'Too many attempts, try again later', code: 'rate_limited' },
            429,
          );
        }
        if (error.status === 400 || error.status === 401) {
          return new UnauthorizedException(INVALID_CREDENTIALS);
        }
        return new HttpException(
          { message: 'Authentication service unavailable', code: 'auth_unavailable' },
          503,
        );
    }
  }
}
