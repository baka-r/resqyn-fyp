import type {
  DiseaseContext,
  LinkDecision,
  MappedPublication,
  MappedRecord,
  MappedStudy,
  UpsertOutcome,
  ValidationIssue,
} from '../domain/types.js';
import type {
  ImportStore,
  Provenance,
  RunContext,
  RunFinish,
  RunStart,
} from '../persistence/store.js';

export interface StoredRecord {
  record: MappedRecord;
  status: 'published' | 'rejected';
  contentHash: string;
  retrievedAt: Date;
  link: LinkDecision | null;
  history: string[];
}

export interface StoredError {
  runId: string;
  sourceRecordRef: string | null;
  code: string;
  message: string;
  rawPayload: unknown;
}

/** In-memory ImportStore for unit tests: same contract as PgImportStore, no database. */
export class MemoryImportStore implements ImportStore {
  readonly records = new Map<string, StoredRecord>();
  readonly errors: StoredError[] = [];
  readonly runs: Array<{ run: RunContext; start: RunStart; finish: RunFinish | null }> = [];
  failOnSourceRecord: string | null = null;

  constructor(private readonly diseases: DiseaseContext[]) {}

  async getDisease(slug: string): Promise<DiseaseContext | null> {
    return this.diseases.find((disease) => disease.slug === slug) ?? null;
  }

  async listPilotDiseases(): Promise<DiseaseContext[]> {
    return this.diseases;
  }

  async startRun(start: RunStart): Promise<RunContext> {
    const run: RunContext = {
      runId: `run-${this.runs.length + 1}`,
      source: start.source,
      dataSourceId: start.source,
      datasetVersionId: 'dv1',
      datasetVersionLabel: 'v1',
      disease: start.disease,
    };
    this.runs.push({ run, start, finish: null });
    return run;
  }

  async finishRun(run: RunContext, finish: RunFinish): Promise<void> {
    const entry = this.runs.find((r) => r.run.runId === run.runId);
    if (entry) entry.finish = finish;
  }

  private key(run: RunContext, record: MappedRecord): string {
    return `${run.source}/${record.sourceRecordId ?? ''}`;
  }

  private upsert(
    run: RunContext,
    record: MappedRecord,
    provenance: Provenance,
    link: LinkDecision,
  ): UpsertOutcome {
    if (record.sourceRecordId === this.failOnSourceRecord)
      throw new Error('simulated database failure');
    const key = this.key(run, record);
    const existing = this.records.get(key);
    if (
      existing &&
      existing.contentHash === provenance.contentHash &&
      existing.status === 'published'
    ) {
      existing.retrievedAt = provenance.retrievedAt;
      return 'unchanged';
    }
    this.records.set(key, {
      record,
      status: 'published',
      contentHash: provenance.contentHash,
      retrievedAt: provenance.retrievedAt,
      link,
      history: [...(existing?.history ?? []), provenance.contentHash],
    });
    return existing ? 'updated' : 'created';
  }

  async savePublication(
    run: RunContext,
    record: MappedPublication,
    provenance: Provenance,
    link: LinkDecision,
  ) {
    return this.upsert(run, record, provenance, link);
  }

  async saveStudy(
    run: RunContext,
    record: MappedStudy,
    provenance: Provenance,
    link: LinkDecision,
  ) {
    return this.upsert(run, record, provenance, link);
  }

  async rejectRecord(
    run: RunContext,
    record: MappedRecord,
    provenance: Provenance,
    issues: ValidationIssue[],
    rawPayload: unknown,
  ): Promise<void> {
    for (const issue of issues) {
      this.errors.push({
        runId: run.runId,
        sourceRecordRef: record.sourceRecordId,
        code: issue.code,
        message: issue.message,
        rawPayload,
      });
    }
    if (!record.title || !record.sourceRecordId) return;
    const key = this.key(run, record);
    if (this.records.get(key)?.status === 'published') return;
    this.records.set(key, {
      record,
      status: 'rejected',
      contentHash: provenance.contentHash,
      retrievedAt: provenance.retrievedAt,
      link: null,
      history: [provenance.contentHash],
    });
  }

  published(): StoredRecord[] {
    return [...this.records.values()].filter((entry) => entry.status === 'published');
  }

  rejected(): StoredRecord[] {
    return [...this.records.values()].filter((entry) => entry.status === 'rejected');
  }
}
