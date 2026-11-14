import type { DataSourceCode, IngestionJob } from '@resqyn/shared';

/** Counts reported for one import run; written to the import_run table. */
export interface IngestionResult {
  fetched: number;
  valid: number;
  invalid: number;
}

/**
 * One connector per approved source (Europe PMC, ClinicalTrials.gov). A connector fetches records
 * through the provider's official API, respecting its terms and rate limits, validates and
 * normalises them, and stores them with source identifiers and retrieval dates.
 */
export interface SourceConnector {
  readonly source: DataSourceCode;
  run(job: IngestionJob): Promise<IngestionResult>;
}
