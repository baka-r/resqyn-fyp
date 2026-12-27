import type { DataSourceCode } from '@resqyn/shared';
import type {
  DiseaseContext,
  ImportWindow,
  LinkDecision,
  MappedPublication,
  MappedRecord,
  MappedStudy,
  UpsertOutcome,
  ValidationIssue,
} from '../domain/types.js';

/** Everything a write needs to know about the import run it belongs to. */
export interface RunContext {
  runId: string;
  source: DataSourceCode;
  dataSourceId: string;
  disease: DiseaseContext;
}

export interface RunStart {
  source: DataSourceCode;
  disease: DiseaseContext;
  queryText: string;
  window: ImportWindow;
  requestedBy?: string;
}

export type RunStatus = 'succeeded' | 'partial' | 'failed';

export interface RunFinish {
  status: RunStatus;
  fetched: number;
  valid: number;
  invalid: number;
  /** What happened to the valid records; a repeated import is all `unchanged`. */
  created: number;
  updated: number;
  unchanged: number;
  errorSummary: string | null;
}

export interface Provenance {
  contentHash: string;
  retrievedAt: Date;
}

/**
 * Persistence used by the importer. Every method that writes a record runs in one transaction, so a
 * record is either completely stored or not stored at all. Stored records are `validated`; researchers
 * see them only after a dataset version is published.
 */
export interface ImportStore {
  getDisease(slug: string): Promise<DiseaseContext | null>;
  /** The pilot diseases (in_pilot = true) with their reviewed synonyms. */
  listPilotDiseases(): Promise<DiseaseContext[]>;
  startRun(start: RunStart): Promise<RunContext>;
  finishRun(run: RunContext, finish: RunFinish): Promise<void>;
  /**
   * Stores a VALID publication as `validated`. Matches an existing one by source record, then by
   * identifier; a changed content hash updates it and adds a source_record row, an unchanged one only
   * bumps retrieved_at. Always keeps the disease link (see LinkDecision). A new record beyond the
   * pilot record limit is reported as an error and returns `capped`.
   */
  savePublication(
    run: RunContext,
    record: MappedPublication,
    provenance: Provenance,
    link: LinkDecision,
  ): Promise<UpsertOutcome>;
  saveStudy(
    run: RunContext,
    record: MappedStudy,
    provenance: Provenance,
    link: LinkDecision,
  ): Promise<UpsertOutcome>;
  /**
   * Records an INVALID record: one import_run_error row per issue and, when the record has a title and
   * a source record id, a `rejected` stub (title and provenance only, no identifiers). Never publishes.
   */
  rejectRecord(
    run: RunContext,
    record: MappedRecord,
    provenance: Provenance,
    issues: ValidationIssue[],
    rawPayload: unknown,
  ): Promise<void>;
}
