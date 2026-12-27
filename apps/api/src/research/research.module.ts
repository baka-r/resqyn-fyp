import { Module } from '@nestjs/common';
import { DashboardService } from './dashboard.service.js';
import { DatasetReader } from './dataset.js';
import { DiseasesService } from './diseases.service.js';
import { EvidenceService } from './evidence.service.js';
import {
  DashboardController,
  DiseasesController,
  EvidenceController,
  PublicationsController,
  StudiesController,
} from './research.controller.js';
import { PublicationsService } from './publications.service.js';
import { StudiesService } from './studies.service.js';

@Module({
  controllers: [
    DiseasesController,
    PublicationsController,
    StudiesController,
    EvidenceController,
    DashboardController,
  ],
  providers: [
    DatasetReader,
    DiseasesService,
    PublicationsService,
    StudiesService,
    EvidenceService,
    DashboardService,
  ],
  exports: [PublicationsService, StudiesService],
})
export class ResearchModule {}
