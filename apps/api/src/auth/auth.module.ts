import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AccountController, AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { GoTrueClient } from './gotrue.client.js';
import { RolesGuard } from './roles.guard.js';
import { TokenVerifier } from './token-verifier.js';
import { UsersRepository } from './users.repository.js';

@Global()
@Module({
  controllers: [AuthController, AccountController],
  providers: [
    AuthService,
    GoTrueClient,
    TokenVerifier,
    UsersRepository,
    // Order matters: authenticate first, then check roles.
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [UsersRepository],
})
export class AuthModule {}
