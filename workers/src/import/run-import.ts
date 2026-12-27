import type { MappedRecord } from '../domain/types.js';
import type { RecordAdapter } from '../connectors/adapter.js';
import { canonicalJson, sha256Hex } from '../lib/text.js';
import { decidePublicationLink, decideStudyLink } from '../linking/disease-match.js';
import type { ImportStore, RunStatus } from '../persistence/store.js';
import { validatePublication, validateStudy } from '../validation/validate.js';

export interface ImportDeps {
  store: ImportStore;
  adapter: RecordAdapter;
  now?: () => Date;
  log?: (message: string) => void;
}

export interface ImportRequest {
  diseaseSlug: string;
  windowStart?: string | null;
  windowEnd?: string | null;
  /** Upper limit of source records to fetch (valid + invalid) in this run. */
  maxRecords: number;
  requestedBy?: string;
}

export interface ImportRunSummary {
  runId: string;
  source: string;
  diseaseSlug: string;
  query: string;
  fetched: number;
  valid: number;
  invalid: number;
  created: number;
  updated: number;
  unchanged: number;
  status: RunStatus;
  errorSummary: string | null;
}

/**
 * The content hash covers what the source says about the record, not when we looked: retrieval time
 * and the source's own revision date are provenance and left out, so an unchanged record keeps its hash.
 */
export function contentHashOf(record: MappedRecord): string {
  return sha256Hex(canonicalJson({ ...record, sourceUpdatedOn: undefined }));
}

function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.length > 1000 ? `${message.slice(0, 997)}...` : message;
}

/**
 * Runs one import: one source for one disease. Every record is mapped, validated and then either
 * stored as validated or recorded as invalid (never published). The run row always ends with
 * records_fetched = records_valid + records_invalid, also when the run fails half-way.
 */
export async function runImport(
  deps: ImportDeps,
  request: ImportRequest,
): Promise<ImportRunSummary> {
  const { store, adapter } = deps;
  const now = deps.now ?? (() => new Date());
  const log = deps.log ?? (() => undefined);

  const disease = await store.getDisease(request.diseaseSlug);
  if (!disease) throw new Error(`Unknown disease "${request.diseaseSlug}"`);
  const defaults = adapter.defaultWindow();
  const window = {
    start: request.windowStart ?? defaults.start,
    end: request.windowEnd ?? defaults.end,
  };
  const query = adapter.buildQuery(disease, window);
  const run = await store.startRun({
    source: adapter.source,
    disease,
    queryText: query,
    window,
    requestedBy: request.requestedBy,
  });
  log(`[${adapter.source}] ${disease.slug}: run ${run.runId} started (max ${request.maxRecords})`);

  let fetched = 0;
  let valid = 0;
  let invalid = 0;
  let created = 0;
  let updated = 0;
  let unchanged = 0;
  let errorSummary: string | null = null;
  let failed = false;

  try {
    for await (const raw of adapter.fetchRecords(query, window, request.maxRecords)) {
      const mapped = adapter.map(raw);
      const provenance = { contentHash: contentHashOf(mapped), retrievedAt: now() };
      const validation =
        mapped.kind === 'publication' ? validatePublication(mapped, now()) : validateStudy(mapped);
      if (validation.ok) {
        const outcome =
          mapped.kind === 'publication'
            ? await store.savePublication(
                run,
                mapped,
                provenance,
                decidePublicationLink(disease, mapped),
              )
            : await store.saveStudy(run, mapped, provenance, decideStudyLink(disease, mapped));
        if (outcome === 'capped') invalid += 1;
        else {
          valid += 1;
          if (outcome === 'created') created += 1;
          else if (outcome === 'updated') updated += 1;
          else unchanged += 1;
        }
      } else {
        await store.rejectRecord(run, mapped, provenance, validation.issues, raw);
        invalid += 1;
      }
      fetched += 1;
      if (fetched % 100 === 0) {
        log(`[${adapter.source}] ${disease.slug}: ${fetched} records processed`);
      }
    }
  } catch (error) {
    failed = true;
    errorSummary = errorMessage(error);
    log(`[${adapter.source}] ${disease.slug}: FAILED after ${fetched} records: ${errorSummary}`);
  }

  if (fetched !== valid + invalid) {
    throw new Error(
      `Import counts are inconsistent: fetched ${fetched} != valid ${valid} + invalid ${invalid}`,
    );
  }
  const status: RunStatus = failed ? 'failed' : invalid > 0 ? 'partial' : 'succeeded';
  await store.finishRun(run, {
    status,
    fetched,
    valid,
    invalid,
    created,
    updated,
    unchanged,
    errorSummary,
  });
  log(
    `[${adapter.source}] ${disease.slug}: ${status}, fetched ${fetched} (valid ${valid}, invalid ${invalid})`,
  );
  return {
    runId: run.runId,
    source: adapter.source,
    diseaseSlug: disease.slug,
    query,
    fetched,
    valid,
    invalid,
    created,
    updated,
    unchanged,
    status,
    errorSummary,
  };
}
