import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '@resqyn/shared';
import type { AuthenticatedRequest } from './auth.types.js';
import { ROLES_KEY } from './decorators.js';
import { RolesGuard } from './roles.guard.js';

function context(roles: Role[] | undefined, userRoles: Role[] | null) {
  const handler = () => undefined;
  if (roles) Reflect.defineMetadata(ROLES_KEY, roles, handler);
  const request: AuthenticatedRequest = {
    headers: {},
    ...(userRoles ? { user: { roles: userRoles } as AuthenticatedRequest['user'] } : {}),
  };
  return {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  it('allows routes without a role requirement', () => {
    expect(guard.canActivate(context(undefined, ['researcher']))).toBe(true);
  });

  it('allows an admin on an admin route', () => {
    expect(guard.canActivate(context(['admin'], ['researcher', 'admin']))).toBe(true);
  });

  it('refuses a researcher on an admin route', () => {
    expect(() => guard.canActivate(context(['admin'], ['researcher']))).toThrow(ForbiddenException);
  });

  it('refuses a request without a user', () => {
    expect(() => guard.canActivate(context(['admin'], null))).toThrow(ForbiddenException);
  });
});
