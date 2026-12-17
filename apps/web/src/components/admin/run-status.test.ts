import { describe, expect, it } from 'vitest';
import { defaultRunId, importRequest, moreErrorsLabel } from './run-status';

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

describe('moreErrorsLabel', () => {
  it('counts what is not shown', () => {
    expect(moreErrorsLabel(3, 3)).toBeNull();
    expect(moreErrorsLabel(4, 3)).toBe('1 more error');
    expect(moreErrorsLabel(10, 3)).toBe('7 more errors');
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
