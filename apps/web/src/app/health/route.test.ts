import { describe, expect, it } from 'vitest';
import { GET } from './route';

describe('GET /health', () => {
  it('reports ok for the web service', async () => {
    const response = GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ status: 'ok', service: 'resqyn-web' });
  });
});
