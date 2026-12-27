import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import {
  detailQuerySchema,
  diseaseListQuerySchema,
  evidenceTypeSchema,
  publicationListQuerySchema,
  recordIdSchema,
  studyListQuerySchema,
  type DashboardSummary,
  type DetailQuery,
  type DiseaseCoverage,
  type DiseaseProfile,
  type DiseaseSummary,
  type EvidencePage,
  type EvidenceType,
  type PublicationDetail,
  type PublicationListQuery,
  type PublicationSummary,
  type SourceIdentity,
  type StudyDetail,
  type StudyListQuery,
  type StudySummary,
} from '@resqyn/shared';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { DashboardService } from './dashboard.service.js';
import { DiseasesService } from './diseases.service.js';
import { EvidenceService } from './evidence.service.js';
import { PublicationsService } from './publications.service.js';
import { StudiesService } from './studies.service.js';

const recordId = () => Param('id', new ZodValidationPipe(recordIdSchema));
const detailQuery = () => Query(new ZodValidationPipe(detailQuerySchema));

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
  profile(@Param('slug') slug: string, @detailQuery() query: DetailQuery): Promise<DiseaseProfile> {
    return this.diseases.profile(slug, query.version);
  }

  @Get(':slug/coverage')
  coverage(
    @Param('slug') slug: string,
    @detailQuery() query: DetailQuery,
  ): Promise<DiseaseCoverage> {
    return this.diseases.coverage(slug, query.version);
  }
}

@Controller('publications')
export class PublicationsController {
  constructor(@Inject(PublicationsService) private readonly publications: PublicationsService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(publicationListQuerySchema)) query: PublicationListQuery,
  ): Promise<EvidencePage<PublicationSummary>> {
    return this.publications.list(query);
  }

  @Get(':id')
  detail(
    @recordId() id: string,
    @CurrentUser() user: AuthenticatedUser,
    @detailQuery() query: DetailQuery,
  ): Promise<PublicationDetail> {
    return this.publications.detail(id, user.id, query);
  }
}

@Controller('studies')
export class StudiesController {
  constructor(@Inject(StudiesService) private readonly studies: StudiesService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(studyListQuerySchema)) query: StudyListQuery,
  ): Promise<EvidencePage<StudySummary>> {
    return this.studies.list(query);
  }

  @Get(':id')
  detail(
    @recordId() id: string,
    @CurrentUser() user: AuthenticatedUser,
    @detailQuery() query: DetailQuery,
  ): Promise<StudyDetail> {
    return this.studies.detail(id, user.id, query);
  }
}

@Controller('evidence')
export class EvidenceController {
  constructor(@Inject(EvidenceService) private readonly evidence: EvidenceService) {}

  @Get(':type/:id/source')
  source(
    @Param('type', new ZodValidationPipe(evidenceTypeSchema)) type: EvidenceType,
    @recordId() id: string,
    @detailQuery() query: DetailQuery,
  ): Promise<SourceIdentity> {
    return this.evidence.identity(type, id, query);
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
