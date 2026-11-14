import { describe, expect, it } from 'vitest';
import {
  DATA_SOURCES,
  healthResponseSchema,
  ingestionJobSchema,
  paginationQuerySchema,
  RECORD_STATUSES,
} from './index';

describe('constants', () => {
  it('lists the record statuses used by the database', () => {
    expect(RECORD_STATUSES).toEqual(['draft', 'validated', 'published', 'rejected']);
  });

  it('only allows the two pilot data sources', () => {
    expect(DATA_SOURCES).toEqual(['europe_pmc', 'clinicaltrials_gov']);
  });
});

describe('schemas', () => {
  it('accepts a valid health response and rejects a bad status', () => {
    const ok = { status: 'ok', service: 'api', version: '0.0.0', time: new Date().toISOString() };
    expect(healthResponseSchema.parse(ok)).toEqual(ok);
    expect(() => healthResponseSchema.parse({ ...ok, status: 'down' })).toThrow();
  });

  it('applies pagination defaults and caps page size', () => {
    expect(paginationQuerySchema.parse({})).toEqual({ page: 1, pageSize: 25 });
    expect(() => paginationQuerySchema.parse({ pageSize: 500 })).toThrow();
  });

  it('rejects ingestion jobs for sources outside the pilot', () => {
    expect(() => ingestionJobSchema.parse({ source: 'pubmed', query: 'asthma' })).toThrow();
    expect(ingestionJobSchema.parse({ source: 'europe_pmc', query: 'asthma' }).query).toBe(
      'asthma',
    );
  });
});
