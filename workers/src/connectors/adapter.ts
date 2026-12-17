import type { DataSourceCode } from '@resqyn/shared';
import type { DiseaseContext, ImportWindow, MappedRecord } from '../domain/types.js';
import type { FetchFn, SleepFn } from '../lib/http.js';

/** What a source adapter needs from its environment; all of it can be replaced in tests. */
export interface AdapterDeps {
  fetch?: FetchFn;
  sleep?: SleepFn;
  now?: () => Date;
  log?: (message: string) => void;
}

/**
 * Knows how to search one source for a disease and how to turn a raw source record into the mapped
 * shape. Validation and storage are shared by all adapters (src/import/run-import.ts).
 */
export interface RecordAdapter<M extends MappedRecord = MappedRecord> {
  readonly source: DataSourceCode;
  readonly kind: M['kind'];
  /** The window used when a job gives none (Europe PMC: 2020-01-01 until today). */
  defaultWindow(): ImportWindow;
  buildQuery(disease: DiseaseContext, window: ImportWindow): string;
  /** Yields raw source records, at most `limit`, following the provider's paging. */
  fetchRecords(query: string, window: ImportWindow, limit: number): AsyncGenerator<unknown>;
  map(raw: unknown): M;
}
