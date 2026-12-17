import type { DataSourceCode } from '@resqyn/shared';
import type { DiseaseContext } from '../domain/types.js';
import type { ImportRunSummary } from './run-import.js';

export const APPROVED_DISEASE_SLUGS = [
  'huntingtons-disease',
  'alzheimers-disease',
  'fabry-disease',
  'gaucher-disease',
  'breast-cancer',
  'appendiceal-cancer',
] as const;

export const DEFAULT_MAX_TOTAL = 5000;
export const DEFAULT_PER_DISEASE: Record<DataSourceCode, number> = {
  europe_pmc: 500,
  clinicaltrials_gov: 300,
};

/** Records one run may fetch: its own per-disease cap, limited by what is left of the overall cap. */
export function capForRun(perDiseaseCap: number, remaining: number): number {
  return Math.max(0, Math.min(perDiseaseCap, remaining));
}

/** Orders diseases as the plan lists them (approved order first, others by name). */
export function orderDiseases(diseases: DiseaseContext[]): DiseaseContext[] {
  const rank = (slug: string): number => {
    const index = (APPROVED_DISEASE_SLUGS as readonly string[]).indexOf(slug);
    return index === -1 ? APPROVED_DISEASE_SLUGS.length : index;
  };
  return [...diseases].sort((a, b) => rank(a.slug) - rank(b.slug) || a.name.localeCompare(b.name));
}

export interface PlanStep {
  source: DataSourceCode;
  diseaseSlug: string;
}

export interface PlanOptions {
  sources: DataSourceCode[];
  diseaseSlugs: string[];
  perDisease: Record<DataSourceCode, number>;
  maxTotal: number;
}

export interface PlanResult {
  runs: ImportRunSummary[];
  /** Steps not started because the overall cap was used up. */
  skipped: PlanStep[];
  totalFetched: number;
}

/**
 * Runs every (disease, source) step in order and keeps the overall cap: a step gets
 * min(per-disease cap, records still allowed), earlier fetched records count against the cap, and
 * the plan stops as soon as nothing is left.
 */
export async function runPlan(
  options: PlanOptions,
  execute: (step: PlanStep, maxRecords: number) => Promise<ImportRunSummary>,
): Promise<PlanResult> {
  const runs: ImportRunSummary[] = [];
  const skipped: PlanStep[] = [];
  let totalFetched = 0;
  for (const diseaseSlug of options.diseaseSlugs) {
    for (const source of options.sources) {
      const step: PlanStep = { source, diseaseSlug };
      const maxRecords = capForRun(options.perDisease[source], options.maxTotal - totalFetched);
      if (maxRecords === 0) {
        skipped.push(step);
        continue;
      }
      const summary = await execute(step, maxRecords);
      runs.push(summary);
      totalFetched += summary.fetched;
    }
  }
  return { runs, skipped, totalFetched };
}
