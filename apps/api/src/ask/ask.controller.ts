import { Body, Controller, HttpCode, Inject, Post } from '@nestjs/common';
import { askSchema, type AskInput, type AskReply } from '@resqyn/shared';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { AskService } from './ask.service.js';

@Controller('ask')
export class AskController {
  constructor(@Inject(AskService) private readonly asking: AskService) {}

  @Post()
  @HttpCode(200)
  ask(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(askSchema)) body: AskInput,
  ): Promise<AskReply> {
    return this.asking.ask(user.id, body);
  }
}
