import { Module } from '@nestjs/common';
import { DashboardService } from './dashboard.service.js';
import { DiseasesService } from './diseases.service.js';
import {
  DashboardController,
  DiseasesController,
  PublicationsController,
  StudiesController,
} from './research.controller.js';
import { PublicationsService } from './publications.service.js';
import { StudiesService } from './studies.service.js';

@Module({
  controllers: [DiseasesController, PublicationsController, StudiesController, DashboardController],
  providers: [DiseasesService, PublicationsService, StudiesService, DashboardService],
  exports: [PublicationsService, StudiesService],
})
export class ResearchModule {}
