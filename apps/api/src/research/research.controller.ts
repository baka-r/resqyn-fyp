import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import {
  diseaseListQuerySchema,
  publicationListQuerySchema,
  studyListQuerySchema,
  type DashboardSummary,
  type DiseaseProfile,
  type DiseaseSummary,
  type Page,
  type PublicationDetail,
  type PublicationListQuery,
  type PublicationSummary,
  type StudyDetail,
  type StudyListQuery,
  type StudySummary,
} from '@resqyn/shared';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { DashboardService } from './dashboard.service.js';
import { DiseasesService } from './diseases.service.js';
import { PublicationsService } from './publications.service.js';
import { StudiesService } from './studies.service.js';

@Controller('diseases')
export class DiseasesController {
  constructor(@Inject(DiseasesService) private readonly diseases: DiseasesService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(diseaseListQuerySchema)) query: { q?: string },
  ): Promise<DiseaseSummary[]> {
    return this.diseases.list(query.q);
  }

  @Get(':slug')
  profile(@Param('slug') slug: string): Promise<DiseaseProfile> {
    return this.diseases.profile(slug);
  }
}

@Controller('publications')
export class PublicationsController {
  constructor(@Inject(PublicationsService) private readonly publications: PublicationsService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(publicationListQuerySchema)) query: PublicationListQuery,
  ): Promise<Page<PublicationSummary>> {
    return this.publications.list(query);
  }

  @Get(':id')
  detail(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PublicationDetail> {
    return this.publications.detail(id, user.id);
  }
}

@Controller('studies')
export class StudiesController {
  constructor(@Inject(StudiesService) private readonly studies: StudiesService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(studyListQuerySchema)) query: StudyListQuery,
  ): Promise<Page<StudySummary>> {
    return this.studies.list(query);
  }

  @Get(':id')
  detail(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser): Promise<StudyDetail> {
    return this.studies.detail(id, user.id);
  }
}

@Controller('dashboard')
export class DashboardController {
  constructor(@Inject(DashboardService) private readonly dashboard: DashboardService) {}

  @Get('summary')
  summary(): Promise<DashboardSummary> {
    return this.dashboard.summary();
  }
}
