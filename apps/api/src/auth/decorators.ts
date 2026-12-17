import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { Role } from '@resqyn/shared';
import type { AuthenticatedRequest, AuthenticatedUser } from './auth.types.js';

export const IS_PUBLIC = 'isPublic';
export const ROLES_KEY = 'roles';

/** Opts a route out of the global AuthGuard (sign-in, registration, health). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Restricts a route to users that hold at least one of the given roles. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/** Injects the signed-in user into a controller method. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.user) throw new Error('CurrentUser used on a route without AuthGuard');
    return request.user;
  },
);
