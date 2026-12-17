import type { DiseaseContext, ImportWindow, MappedStudy } from '../domain/types.js';
import { parseSourceDate, type MappedDate } from '../lib/dates.js';
import { createHttpClient, HttpError } from '../lib/http.js';
import { nonEmpty } from '../lib/text.js';
import type { AdapterDeps, RecordAdapter } from './adapter.js';

export const CLINICALTRIALS_STUDIES_URL = 'https://clinicaltrials.gov/api/v2/studies';
export const CLINICALTRIALS_PAGE_SIZE = 100;

/** Only the fields that are mapped are requested (the API returns far more by default). */
export const CLINICALTRIALS_FIELDS = [
  'protocolSection.identificationModule.nctId',
  'protocolSection.identificationModule.briefTitle',
  'protocolSection.identificationModule.officialTitle',
  'protocolSection.statusModule.overallStatus',
  'protocolSection.statusModule.startDateStruct',
  'protocolSection.statusModule.completionDateStruct',
  'protocolSection.statusModule.lastUpdatePostDateStruct',
  'protocolSection.conditionsModule.conditions',
  'protocolSection.designModule.studyType',
  'protocolSection.designModule.phases',
].join(',');

/*
 * Live findings (checked 16 Dec 2026):
 *  - query.cond accepts ("phrase" OR "phrase"); an unbalanced bracket answers 400 with a text error.
 *    The server expands synonyms itself (searching "Angiokeratoma corporis diffusum" returns the same
 *    258 studies as "Fabry disease"), so the OR list mostly documents intent.
 *  - Paging: pageSize (max 1000, 100 used) and pageToken from `nextPageToken`; the last page has no
 *    nextPageToken. countTotal=true adds totalCount to the first page only.
 *  - Enumerations seen over ~830 studies of four pilot diseases: phases are an array (NA, EARLY_PHASE1,
 *    PHASE1..PHASE4, combinations [PHASE1,PHASE2] and [PHASE2,PHASE3]); studies without phase (mostly
 *    observational) have NO designModule.phases key at all; dates are YYYY-MM-DD or YYYY-MM; some
 *    expanded-access studies have no start/completion date; overallStatus also takes the
 *    expanded-access values AVAILABLE, NO_LONGER_AVAILABLE, APPROVED_FOR_MARKETING (not in
 *    lookup_study_status yet).
 *  - filter.advanced=AREA[LastUpdatePostDate]RANGE[start,end] works and is used when a window is given.
 *  - No rate-limit headers are returned and the limit is not documented here, so the client keeps to
 *    at most one request per second and backs off on 429 (honouring Retry-After).
 */

type Json = Record<string, unknown>;

function asObject(value: unknown): Json | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Json)
    : null;
}

/** query.cond value: the disease name and its reviewed synonyms as quoted phrases joined by OR. */
export function buildClinicalTrialsCondition(disease: DiseaseContext): string {
  const phrases = [...new Set([disease.name, ...disease.synonyms])]
    .map((phrase) => phrase.replace(/["\\]/g, ' ').trim())
    .filter((phrase) => phrase.length > 0)
    .map((phrase) => `"${phrase}"`);
  return `(${phrases.join(' OR ')})`;
}

const PHASE_ORDER = ['EARLY_PHASE1', 'PHASE1', 'PHASE2', 'PHASE3', 'PHASE4', 'NA'];

/**
 * Maps the phases array to one lookup_study_phase code.
 * [] or missing = UNKNOWN ("not reported"); [NA] = NA ("not applicable"), a real value.
 * [PHASE1, PHASE2] = PHASE1_PHASE2 and [PHASE2, PHASE3] = PHASE2_PHASE3. Any other combination is
 * joined with "_" and fails validation (STUDY_PHASE_UNKNOWN_VALUE) instead of being guessed.
 */
export function mapPhases(phases: unknown): string {
  if (!Array.isArray(phases)) return 'UNKNOWN';
  const values = [
    ...new Set(
      phases
        .filter((p): p is string => typeof p === 'string' && p.trim() !== '')
        .map((p) => p.trim().toUpperCase()),
    ),
  ];
  if (values.length === 0) return 'UNKNOWN';
  values.sort((a, b) => {
    const ia = PHASE_ORDER.indexOf(a);
    const ib = PHASE_ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
  });
  return values.join('_');
}

function mapStructDate(value: unknown): MappedDate | null {
  const date = nonEmpty(asObject(value)?.date);
  return date ? parseSourceDate(date) : null;
}

function upper(value: unknown, fallback: string): string {
  const text = nonEmpty(value);
  return text ? text.toUpperCase() : fallback;
}

/** Maps one study of the v2 API. Never throws: problems are left for validation to report. */
export function mapClinicalTrialsStudy(raw: unknown): MappedStudy {
  const protocol = asObject(asObject(raw)?.protocolSection) ?? {};
  const identification = asObject(protocol.identificationModule);
  const status = asObject(protocol.statusModule);
  const design = asObject(protocol.designModule);
  const conditionsModule = asObject(protocol.conditionsModule);
  const nctId = nonEmpty(identification?.nctId);
  const rawConditions = Array.isArray(conditionsModule?.conditions)
    ? conditionsModule.conditions
    : [];
  const conditions = [
    ...new Set(rawConditions.map((c) => nonEmpty(c)).filter((c): c is string => c !== null)),
  ];
  const updated = mapStructDate(status?.lastUpdatePostDateStruct);

  return {
    kind: 'study',
    sourceRecordId: nctId,
    sourceUrl: nctId ? `https://clinicaltrials.gov/study/${nctId}` : null,
    sourceUpdatedOn: updated?.value ?? null,
    nctId,
    title: nonEmpty(identification?.briefTitle) ?? nonEmpty(identification?.officialTitle),
    studyType: upper(design?.studyType, 'UNKNOWN'),
    phase: mapPhases(design?.phases),
    status: upper(status?.overallStatus, 'UNKNOWN'),
    startDate: mapStructDate(status?.startDateStruct),
    completionDate: mapStructDate(status?.completionDateStruct),
    conditions,
  };
}

export function createClinicalTrialsAdapter(deps: AdapterDeps = {}): RecordAdapter<MappedStudy> {
  const http = createHttpClient({
    fetch: deps.fetch,
    sleep: deps.sleep,
    userAgent: 'ResqynIngestion/0.1 (academic research prototype)',
    minIntervalMs: 1000,
    timeoutMs: 60_000,
    maxRetries: 5,
    backoffBaseMs: 2000,
    onRetry: (info) =>
      deps.log?.(
        `[clinicaltrials_gov] retry ${info.attempt} in ${Math.round(info.waitMs / 1000)}s: ${info.reason}`,
      ),
  });

  return {
    source: 'clinicaltrials_gov',
    kind: 'study',
    // No date filter by default: the registry is small enough per disease and old studies matter.
    defaultWindow: () => ({ start: null, end: null }),
    map: mapClinicalTrialsStudy,

    buildQuery(disease: DiseaseContext, _window: ImportWindow): string {
      // The window is a separate request filter (see fetchRecords), not part of query.cond.
      return buildClinicalTrialsCondition(disease);
    },

    async *fetchRecords(
      query: string,
      window: ImportWindow,
      limit: number,
    ): AsyncGenerator<unknown> {
      const pageSize = Math.min(CLINICALTRIALS_PAGE_SIZE, Math.max(1, limit));
      const seenTokens = new Set<string>();
      let token: string | null = null;
      let yielded = 0;
      while (yielded < limit) {
        const url = new URL(CLINICALTRIALS_STUDIES_URL);
        url.searchParams.set('query.cond', query);
        if (window.start || window.end) {
          const range = `${window.start ?? 'MIN'},${window.end ?? 'MAX'}`;
          url.searchParams.set('filter.advanced', `AREA[LastUpdatePostDate]RANGE[${range}]`);
        }
        url.searchParams.set('fields', CLINICALTRIALS_FIELDS);
        url.searchParams.set('pageSize', String(pageSize));
        if (token === null) url.searchParams.set('countTotal', 'true');
        else url.searchParams.set('pageToken', token);

        const body = asObject(await http.getJson(url.toString()));
        const studies = body?.studies;
        if (!body || !Array.isArray(studies)) {
          throw new HttpError(
            'Unexpected ClinicalTrials.gov response: studies is missing',
            null,
            url.toString(),
          );
        }
        for (const study of studies) {
          if (yielded >= limit) return;
          yielded += 1;
          yield study;
        }
        const next = nonEmpty(body.nextPageToken);
        if (studies.length === 0 || next === null || seenTokens.has(next)) return;
        seenTokens.add(next);
        token = next;
      }
    },
  };
}
