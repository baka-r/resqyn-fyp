import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseEnumPipe,
  Post,
  Put,
} from '@nestjs/common';
import { noteSchema, type NoteInput, type SavedRecord } from '@resqyn/shared';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { WorkspaceService } from './workspace.service.js';

enum RecordKind {
  publication = 'publication',
  study = 'study',
}

@Controller('workspace')
export class WorkspaceController {
  constructor(@Inject(WorkspaceService) private readonly workspace: WorkspaceService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser): Promise<SavedRecord[]> {
    return this.workspace.list(user.id);
  }

  @Put('records/:kind/:recordId')
  @HttpCode(204)
  async save(
    @CurrentUser() user: AuthenticatedUser,
    @Param('kind', new ParseEnumPipe(RecordKind)) kind: RecordKind,
    @Param('recordId') recordId: string,
  ): Promise<void> {
    await this.workspace.save(user.id, kind, recordId);
  }

  @Delete('records/:kind/:recordId')
  @HttpCode(204)
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('kind', new ParseEnumPipe(RecordKind)) kind: RecordKind,
    @Param('recordId') recordId: string,
  ): Promise<void> {
    await this.workspace.remove(user.id, kind, recordId);
  }

  @Post('records/:kind/:recordId/note')
  @HttpCode(204)
  async saveNote(
    @CurrentUser() user: AuthenticatedUser,
    @Param('kind', new ParseEnumPipe(RecordKind)) kind: RecordKind,
    @Param('recordId') recordId: string,
    @Body(new ZodValidationPipe(noteSchema)) body: NoteInput,
  ): Promise<void> {
    await this.workspace.saveNote(user.id, kind, recordId, body.body);
  }
}
