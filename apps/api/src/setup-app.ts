import { VersioningType, type INestApplication } from '@nestjs/common';
import helmet from 'helmet';

/** HTTP setup shared by the server and the integration tests. */
export function setupApp(app: INestApplication, corsOrigins: string[]): void {
  app.use(helmet());
  app.enableCors({ origin: corsOrigins, credentials: true });
  // Business routes live under /api/v1/...; /health stays unversioned for container health checks.
  app.setGlobalPrefix('api', { exclude: ['health'] });
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
}
