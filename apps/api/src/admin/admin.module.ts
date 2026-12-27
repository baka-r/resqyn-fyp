import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { DatasetsService } from './datasets.service.js';
import { IngestionQueue } from './ingestion-queue.service.js';

@Module({
  controllers: [AdminController],
  providers: [AdminService, DatasetsService, IngestionQueue],
})
export class AdminModule {}
