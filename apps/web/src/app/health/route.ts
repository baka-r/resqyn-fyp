import { healthResponseSchema } from '@resqyn/shared';

export const dynamic = 'force-dynamic';

export function GET() {
  const body = healthResponseSchema.parse({
    status: 'ok',
    service: 'resqyn-web',
    version: process.env.APP_VERSION ?? '0.0.0',
    time: new Date().toISOString(),
  });
  return Response.json(body);
}
