import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  it('reports ok with the service name and configured version', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: ConfigService, useValue: { get: () => '1.2.3' } }],
    }).compile();

    const result = moduleRef.get(HealthController).check();

    expect(result.status).toBe('ok');
    expect(result.service).toBe('resqyn-api');
    expect(result.version).toBe('1.2.3');
    expect(Number.isNaN(Date.parse(result.time))).toBe(false);
  });
});
