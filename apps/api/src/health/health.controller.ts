import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { healthResponseSchema, type HealthResponse } from '@resqyn/shared';
import type { Env } from '../config/env.js';

@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController {
  constructor(private readonly config: ConfigService<Env, true>) {}

  @Get()
  check(): HealthResponse {
    return healthResponseSchema.parse({
      status: 'ok',
      service: 'resqyn-api',
      version: this.config.get('APP_VERSION', { infer: true }),
      time: new Date().toISOString(),
    });
  }
}
