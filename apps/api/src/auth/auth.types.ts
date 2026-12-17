import type { Role } from '@resqyn/shared';

/** The signed-in user the AuthGuard attaches to the request. */
export interface AuthenticatedUser {
  /** app_user.id */
  id: string;
  /** GoTrue auth.users.id */
  authUserId: string;
  email: string;
  displayName: string | null;
  roles: Role[];
  sessionId: string;
  accessToken: string;
}

export interface AuthenticatedRequest {
  headers: Record<string, string | string[] | undefined>;
  user?: AuthenticatedUser;
}
