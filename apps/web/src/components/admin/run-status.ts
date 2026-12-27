import type { ImportRunSummary } from '@resqyn/shared';

export type RunStatus = ImportRunSummary['status'];

export const RUN_STATUS: Record<
  RunStatus,
  { label: string; tone: 'success' | 'warning' | 'danger' | 'info' }
> = {
  succeeded: { label: 'Success', tone: 'success' },
  partial: { label: 'Partial', tone: 'warning' },
  failed: { label: 'Failed', tone: 'danger' },
  running: { label: 'Running', tone: 'info' },
};

/** The run shown in the error panel first: the first one with invalid records, else the first. */
export function defaultRunId(
  runs: Pick<ImportRunSummary, 'id' | 'invalid' | 'status'>[],
): string | null {
  const withProblems = runs.find((run) => run.invalid > 0 || run.status === 'failed');
  return (withProblems ?? runs[0])?.id ?? null;
}

export const ERROR_PAGE_SIZE = 10;

/** What happened to the valid records, or null for runs made before this was recorded. */
export function outcomeLabel(
  run: Pick<ImportRunSummary, 'created' | 'updated' | 'unchanged'>,
): string | null {
  if (run.created === null || run.updated === null || run.unchanged === null) return null;
  return `${run.created} new, ${run.updated} updated, ${run.unchanged} unchanged`;
}

export const DISEASE_OPTIONS = [
  { slug: '', label: 'All approved diseases' },
  { slug: 'huntingtons-disease', label: "Huntington's disease" },
  { slug: 'alzheimers-disease', label: "Alzheimer's disease" },
  { slug: 'fabry-disease', label: 'Fabry disease' },
  { slug: 'gaucher-disease', label: 'Gaucher disease' },
  { slug: 'breast-cancer', label: 'Breast cancer' },
  { slug: 'appendiceal-cancer', label: 'Appendiceal cancer' },
] as const;

export const SOURCE_OPTIONS = [
  { value: 'europe_pmc', label: 'Europe PMC' },
  { value: 'clinicaltrials_gov', label: 'ClinicalTrials.gov' },
] as const;

/** Request body for POST /admin/imports. */
export function importRequest(
  source: string,
  diseaseSlug: string,
): { source: string; diseaseSlug?: string } {
  return diseaseSlug ? { source, diseaseSlug } : { source };
}
