import { Module } from '@nestjs/common';
import { DatasetReader } from '../research/dataset.js';
import { AiClient } from './ai.client.js';
import { AskController } from './ask.controller.js';
import { AskService } from './ask.service.js';
import { AskEvidence } from './evidence.repository.js';

@Module({
  controllers: [AskController],
  providers: [AskService, AskEvidence, AiClient, DatasetReader],
})
export class AskModule {}
