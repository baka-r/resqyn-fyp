import { describe, expect, it } from 'vitest';
import type { DataSourceCode } from '@resqyn/shared';
import { FABRY, GAUCHER } from '../testing/helpers.js';
import { capForRun, orderDiseases, runPlan, type PlanStep } from './plan.js';
import type { ImportRunSummary } from './run-import.js';

function summary(step: PlanStep, fetched: number): ImportRunSummary {
  return {
    runId: `${step.source}-${step.diseaseSlug}`,
    source: step.source,
    diseaseSlug: step.diseaseSlug,
    query: '',
    fetched,
    valid: fetched,
    invalid: 0,
    created: fetched,
    updated: 0,
    unchanged: 0,
    status: 'succeeded',
    errorSummary: null,
  };
}

const perDisease: Record<DataSourceCode, number> = { europe_pmc: 500, clinicaltrials_gov: 300 };
const sources: DataSourceCode[] = ['europe_pmc', 'clinicaltrials_gov'];
const diseases = ['a', 'b', 'c', 'd', 'e', 'f'];

describe('capForRun', () => {
  it('is the smaller of the per-disease cap and what is left', () => {
    expect(capForRun(500, 5000)).toBe(500);
    expect(capForRun(500, 120)).toBe(120);
    expect(capForRun(500, 0)).toBe(0);
    expect(capForRun(500, -5)).toBe(0);
  });
});

describe('runPlan', () => {
  it('gives every step its full per-disease cap while the overall cap allows it', async () => {
    const caps: number[] = [];
    const result = await runPlan(
      { sources, diseaseSlugs: diseases, perDisease, maxTotal: 5000 },
      async (step, max) => {
        caps.push(max);
        return summary(step, max);
      },
    );
    expect(result.totalFetched).toBe(6 * 500 + 6 * 300);
    expect(result.totalFetched).toBeLessThanOrEqual(5000);
    expect(result.skipped).toEqual([]);
    expect(caps.slice(0, 2)).toEqual([500, 300]);
  });

  it('counts earlier runs against the cap, shrinks the next run and stops when exhausted', async () => {
    const caps: number[] = [];
    const result = await runPlan(
      { sources, diseaseSlugs: diseases, perDisease, maxTotal: 1000 },
      async (step, max) => {
        caps.push(max);
        return summary(step, max);
      },
    );
    // a: 500 + 300, b: min(500, 200) = 200, then nothing is left
    expect(caps).toEqual([500, 300, 200]);
    expect(result.totalFetched).toBe(1000);
    expect(result.skipped).toHaveLength(12 - 3);
    expect(result.skipped[0]).toEqual({ source: 'clinicaltrials_gov', diseaseSlug: 'b' });
  });

  it('counts what a run really fetched, which can be less than its cap', async () => {
    const caps: number[] = [];
    await runPlan(
      { sources: ['europe_pmc'], diseaseSlugs: ['a', 'b'], perDisease, maxTotal: 600 },
      async (step, max) => {
        caps.push(max);
        return summary(step, 100); // the source had only 100 hits
      },
    );
    expect(caps).toEqual([500, 500]);
  });
});

describe('orderDiseases', () => {
  it('lists the approved diseases in their agreed order', () => {
    const order = orderDiseases([GAUCHER, FABRY, { ...FABRY, slug: 'zzz', name: 'Zzz' }]).map(
      (d) => d.slug,
    );
    expect(order).toEqual(['fabry-disease', 'gaucher-disease', 'zzz']);
  });
});
