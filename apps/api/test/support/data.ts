/**
 * Builds test evidence the same way production does: a raw source record goes through the real
 * connector mapping, validation, linking and PgImportStore. Titles decide the link: with the
 * disease name the link is approved, without it the record waits for review.
 */
import type { DataSourceCode } from '@resqyn/shared';
import type { RecordAdapter } from '../../../../workers/src/connectors/adapter.js';
import { mapClinicalTrialsStudy } from '../../../../workers/src/connectors/clinicaltrials.js';
import { mapEuropePmcRecord } from '../../../../workers/src/connectors/europe-pmc.js';
import type { MappedRecord } from '../../../../workers/src/domain/types.js';
import { runImport, type ImportRunSummary } from '../../../../workers/src/import/run-import.js';
import { PgImportStore } from '../../../../workers/src/persistence/pg-store.js';
import type { TestDatabase } from './db.js';

export interface PublicationSpec {
  pmid?: string | null;
  doi?: string | null;
  pmcid?: string | null;
  title: string;
  date?: string;
  journal?: string | null;
  abstract?: string | null;
  authors?: string;
}

export function rawPublication(spec: PublicationSpec): Record<string, unknown> {
  const key = spec.pmid ?? spec.pmcid ?? spec.doi ?? spec.title.replace(/\W+/g, '-');
  return {
    id: String(key),
    source: spec.pmid ? 'MED' : 'PPR',
    ...(spec.pmid ? { pmid: spec.pmid } : {}),
    ...(spec.pmcid ? { pmcid: spec.pmcid } : {}),
    ...(spec.doi === null || spec.doi === undefined ? {} : { doi: spec.doi }),
    title: spec.title,
    authorString: spec.authors ?? 'Khan A, Ali B.',
    ...(spec.abstract === null ? {} : { abstractText: spec.abstract ?? 'A short abstract.' }),
    ...(spec.journal === null
      ? {}
      : {
          journalInfo: {
            journal: { title: spec.journal ?? 'Journal of Tests', issn: '1234-5678' },
          },
        }),
    ...(spec.date === '' ? {} : { firstPublicationDate: spec.date ?? '2024-03-05' }),
  };
}

export interface StudySpec {
  nctId: string;
  title: string;
  phases?: string[] | null;
  status?: string;
  type?: string;
  start?: string | null;
  completion?: string | null;
  conditions?: string[];
}

export function rawStudy(spec: StudySpec): Record<string, unknown> {
  return {
    protocolSection: {
      identificationModule: { nctId: spec.nctId, briefTitle: spec.title },
      statusModule: {
        overallStatus: spec.status ?? 'COMPLETED',
        ...(spec.start === null ? {} : { startDateStruct: { date: spec.start ?? '2023-01' } }),
        ...(spec.completion === null
          ? {}
          : { completionDateStruct: { date: spec.completion ?? '2025-06-30' } }),
        lastUpdatePostDateStruct: { date: '2026-01-15' },
      },
      designModule: {
        studyType: spec.type ?? 'INTERVENTIONAL',
        ...(spec.phases === null ? {} : { phases: spec.phases ?? ['PHASE2'] }),
      },
      conditionsModule: { conditions: spec.conditions ?? [] },
    },
  };
}

/** An adapter that serves the given raw records instead of calling the source. */
function fixtureAdapter(source: DataSourceCode, records: unknown[]): RecordAdapter {
  const publication = source === 'europe_pmc';
  return {
    source,
    kind: publication ? 'publication' : 'study',
    defaultWindow: () => ({ start: '2020-01-01', end: '2026-12-27' }),
    buildQuery: () => 'integration test',
    async *fetchRecords(_query, _window, limit) {
      yield* records.slice(0, limit);
    },
    map: (raw): MappedRecord =>
      publication ? mapEuropePmcRecord(raw) : mapClinicalTrialsStudy(raw),
  };
}

export function importRecords(
  database: TestDatabase,
  source: DataSourceCode,
  diseaseSlug: string,
  records: unknown[],
): Promise<ImportRunSummary> {
  return runImport(
    { store: new PgImportStore(database.pool), adapter: fixtureAdapter(source, records) },
    { diseaseSlug, maxRecords: 5000 },
  );
}

export const importPublications = (
  database: TestDatabase,
  diseaseSlug: string,
  specs: PublicationSpec[],
): Promise<ImportRunSummary> =>
  importRecords(database, 'europe_pmc', diseaseSlug, specs.map(rawPublication));

export const importStudies = (
  database: TestDatabase,
  diseaseSlug: string,
  specs: StudySpec[],
): Promise<ImportRunSummary> =>
  importRecords(database, 'clinicaltrials_gov', diseaseSlug, specs.map(rawStudy));

export const publish = async (database: TestDatabase, note = 'test'): Promise<void> => {
  await database.query('select publish_dataset(null, $1)', [note]);
};
