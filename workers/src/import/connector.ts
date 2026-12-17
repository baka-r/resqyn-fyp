import type { IngestionJob } from '@resqyn/shared';
import type { RecordAdapter } from '../connectors/adapter.js';
import type { IngestionResult, SourceConnector } from '../connectors/types.js';
import type { ImportStore } from '../persistence/store.js';
import { orderDiseases, DEFAULT_PER_DISEASE } from './plan.js';
import { runImport, type ImportRunSummary } from './run-import.js';

export interface ConnectorOptions {
  store: ImportStore;
  adapter: RecordAdapter;
  now?: () => Date;
  log?: (message: string) => void;
}

/**
 * Adapts an adapter plus the shared import pipeline to the SourceConnector the queue worker uses.
 * A job with a diseaseSlug imports that disease; a job without one loops over the pilot diseases and
 * shares job.maxRecords between them. job.query is a free-text label: the search always comes from
 * the disease name and its reviewed synonyms, so what is imported never depends on caller input.
 */
export function createSourceConnector(options: ConnectorOptions): SourceConnector {
  const { store, adapter } = options;
  return {
    source: adapter.source,
    async run(job: IngestionJob): Promise<IngestionResult> {
      const slugs = job.diseaseSlug
        ? [job.diseaseSlug]
        : orderDiseases(await store.listPilotDiseases()).map((disease) => disease.slug);
      const perDisease = DEFAULT_PER_DISEASE[adapter.source];
      const total = { fetched: 0, valid: 0, invalid: 0 };
      const failures: ImportRunSummary[] = [];
      let remaining = job.maxRecords ?? Number.POSITIVE_INFINITY;
      for (const diseaseSlug of slugs) {
        const maxRecords = job.diseaseSlug
          ? (job.maxRecords ?? perDisease)
          : Math.min(perDisease, remaining);
        if (maxRecords <= 0) break;
        const summary = await runImport(
          { store, adapter, now: options.now, log: options.log },
          {
            diseaseSlug,
            windowStart: job.windowStart,
            windowEnd: job.windowEnd,
            maxRecords,
            requestedBy: job.requestedBy,
          },
        );
        total.fetched += summary.fetched;
        total.valid += summary.valid;
        total.invalid += summary.invalid;
        remaining -= summary.fetched;
        if (summary.status === 'failed') failures.push(summary);
      }
      if (failures.length > 0) {
        const detail = failures
          .map((f) => `${f.diseaseSlug}: ${f.errorSummary ?? 'failed'}`)
          .join('; ');
        throw new Error(`Import failed for ${failures.length} disease(s): ${detail}`);
      }
      return total;
    },
  };
}
