import { describe, expect, it } from 'vitest';
import { yearRangeLabel } from './year-range';

describe('yearRangeLabel', () => {
  it('describes each form of the range', () => {
    expect(yearRangeLabel('', '')).toBe('Any');
    expect(yearRangeLabel('2020', '2026')).toBe('2020 - 2026');
    expect(yearRangeLabel('2020', '2020')).toBe('2020');
    expect(yearRangeLabel('2020', '')).toBe('2020 or later');
    expect(yearRangeLabel('', '2015')).toBe('Up to 2015');
  });
});
