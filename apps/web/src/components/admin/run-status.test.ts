import { describe, expect, it } from 'vitest';
import { defaultRunId, importRequest, outcomeLabel } from './run-status';

describe('defaultRunId', () => {
  it('is null without runs', () => {
    expect(defaultRunId([])).toBeNull();
  });
  it('prefers the first run with invalid records or a failure', () => {
    expect(
      defaultRunId([
        { id: 'a', invalid: 0, status: 'succeeded' },
        { id: 'b', invalid: 2, status: 'partial' },
        { id: 'c', invalid: 1, status: 'failed' },
      ]),
    ).toBe('b');
    expect(
      defaultRunId([
        { id: 'a', invalid: 0, status: 'succeeded' },
        { id: 'b', invalid: 0, status: 'failed' },
      ]),
    ).toBe('b');
  });
  it('falls back to the first run', () => {
    expect(defaultRunId([{ id: 'a', invalid: 0, status: 'succeeded' }])).toBe('a');
  });
});

describe('outcomeLabel', () => {
  it('separates new records from repeats', () => {
    expect(outcomeLabel({ created: 0, updated: 2, unchanged: 40 })).toBe(
      '0 new, 2 updated, 40 unchanged',
    );
  });
  it('says nothing for a run that did not record it', () => {
    expect(outcomeLabel({ created: null, updated: null, unchanged: null })).toBeNull();
  });
});

describe('importRequest', () => {
  it('leaves the disease out for all approved diseases', () => {
    expect(importRequest('europe_pmc', '')).toEqual({ source: 'europe_pmc' });
    expect(importRequest('clinicaltrials_gov', 'fabry-disease')).toEqual({
      source: 'clinicaltrials_gov',
      diseaseSlug: 'fabry-disease',
    });
  });
});
