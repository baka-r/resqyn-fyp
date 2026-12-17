import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import {
  paginationQuerySchema,
  reviewLinkSchema,
  startImportSchema,
  type ImportRunError,
  type ImportRunSummary,
  type LinkReviewItem,
  type Page,
  type PaginationQuery,
  type ReviewLinkInput,
  type StartImportInput,
} from '@resqyn/shared';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { AdminService } from './admin.service.js';

/** Everything under /admin needs the admin role (RolesGuard). */
@Roles('admin')
@Controller('admin')
export class AdminController {
  constructor(@Inject(AdminService) private readonly admin: AdminService) {}

  @Get('import-runs')
  runs(
    @Query(new ZodValidationPipe(paginationQuerySchema)) query: PaginationQuery,
  ): Promise<Page<ImportRunSummary>> {
    return this.admin.listRuns(query.page, query.pageSize);
  }

  @Get('import-runs/:id/errors')
  errors(@Param('id') id: string): Promise<{ total: number; errors: ImportRunError[] }> {
    return this.admin.runErrors(id);
  }

  @Post('imports')
  @HttpCode(202)
  start(
    @Body(new ZodValidationPipe(startImportSchema)) body: StartImportInput,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ jobId: string }> {
    return this.admin.startImport(body, user.id);
  }

  @Get('links')
  async links(): Promise<{ pending: number; items: LinkReviewItem[] }> {
    const [items, pending] = await Promise.all([
      this.admin.pendingLinks(),
      this.admin.pendingLinkCount(),
    ]);
    return { pending, items };
  }

  @Patch('links/:kind/:id')
  @HttpCode(204)
  async review(
    @Param('kind') kind: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(reviewLinkSchema)) body: ReviewLinkInput,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.admin.reviewLink(kind, id, body, user.id);
  }
}
