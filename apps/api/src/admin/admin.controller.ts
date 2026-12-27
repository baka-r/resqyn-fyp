import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import {
  linkListQuerySchema,
  paginationQuerySchema,
  publishDatasetSchema,
  recordIdSchema,
  reviewLinkSchema,
  startImportSchema,
  type DatasetPreview,
  type DatasetVersionSummary,
  type ImportRunError,
  type ImportRunSummary,
  type LinkListQuery,
  type LinkReviewPage,
  type Page,
  type PaginationQuery,
  type PublishDatasetInput,
  type ReviewLinkInput,
  type StartImportInput,
} from '@resqyn/shared';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { AdminService } from './admin.service.js';
import { DatasetsService } from './datasets.service.js';

const recordId = () => Param('id', new ZodValidationPipe(recordIdSchema));
const pageQuery = () => Query(new ZodValidationPipe(paginationQuerySchema));

/** Everything under /admin needs the admin role (RolesGuard). */
@Roles('admin')
@Controller('admin')
export class AdminController {
  constructor(
    @Inject(AdminService) private readonly admin: AdminService,
    @Inject(DatasetsService) private readonly datasets: DatasetsService,
  ) {}

  @Get('import-runs')
  runs(@pageQuery() query: PaginationQuery): Promise<Page<ImportRunSummary>> {
    return this.admin.listRuns(query.page, query.pageSize);
  }

  @Get('import-runs/:id/errors')
  errors(
    @recordId() id: string,
    @pageQuery() query: PaginationQuery,
  ): Promise<Page<ImportRunError> & { errors: ImportRunError[] }> {
    return this.admin.runErrors(id, query.page, query.pageSize);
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
  links(
    @Query(new ZodValidationPipe(linkListQuerySchema)) query: LinkListQuery,
  ): Promise<LinkReviewPage> {
    return this.admin.links(query);
  }

  @Patch('links/:kind/:id')
  @HttpCode(204)
  async review(
    @Param('kind') kind: string,
    @recordId() id: string,
    @Body(new ZodValidationPipe(reviewLinkSchema)) body: ReviewLinkInput,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.admin.reviewLink(kind, id, body, user.id);
  }

  @Get('datasets')
  versions(@pageQuery() query: PaginationQuery): Promise<Page<DatasetVersionSummary>> {
    return this.datasets.list(query.page, query.pageSize);
  }

  @Get('datasets/preview')
  preview(): Promise<DatasetPreview> {
    return this.datasets.preview();
  }

  @Post('datasets/publish')
  @HttpCode(201)
  publish(
    @Body(new ZodValidationPipe(publishDatasetSchema)) body: PublishDatasetInput,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<DatasetVersionSummary> {
    return this.datasets.publish(user.id, body.note);
  }
}
