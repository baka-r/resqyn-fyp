import type { TextLevel } from '@resqyn/shared';
import type { DiseaseContext, ImportWindow, MappedPublication } from '../domain/types.js';
import { parseSourceDate, toIsoDate, type MappedDate } from '../lib/dates.js';
import { createHttpClient, HttpError } from '../lib/http.js';
import { cleanText, nonEmpty } from '../lib/text.js';
import type { AdapterDeps, RecordAdapter } from './adapter.js';

export const EUROPE_PMC_SEARCH_URL = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search';
export const EUROPE_PMC_DEFAULT_START = '2020-01-01';
export const EUROPE_PMC_PAGE_SIZE = 100;

/*
 * Live findings (checked 16 Dec 2026, see docs/sprints/sprint-1/validation-rules.md):
 *  - Query syntax: ("phrase" OR "phrase") AND SRC:MED AND FIRST_PDATE:[YYYY-MM-DD TO YYYY-MM-DD]
 *    works as is (quotes for phrases, apostrophes inside quotes are fine, date range is inclusive).
 *  - Paging: resultType=core&format=json&pageSize=100&cursorMark=* returns `nextCursorMark` (and a
 *    ready-made `nextPageUrl`) while more results exist. On the LAST page `nextCursorMark` is absent
 *    altogether; asking again with a cursor past the end returns the same page. The importer therefore
 *    stops when nextCursorMark is missing, repeats the cursor it sent, the page is empty, or hitCount
 *    has been reached. nextPageUrl is not needed and not used.
 *  - Latency is high and variable (15-55 s per page of 100 on the day of testing), so the default
 *    timeout is generous and timeouts are retried like 5xx responses.
 *  - No rate-limit headers are returned; the client keeps to at most ~3 requests per second anyway.
 */

type Json = Record<string, unknown>;

function asObject(value: unknown): Json | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Json)
    : null;
}

function str(value: unknown): string | null {
  if (typeof value === 'number') return String(value);
  return nonEmpty(value);
}

/** The Europe PMC query for a disease: its name and reviewed synonyms, MEDLINE records, date window. */
export function buildEuropePmcQuery(
  disease: DiseaseContext,
  window: ImportWindow,
  today: string,
): string {
  const phrases = [...new Set([disease.name, ...disease.synonyms])]
    .map((phrase) => phrase.replace(/["\\]/g, ' ').trim())
    .filter((phrase) => phrase.length > 0)
    .map((phrase) => `"${phrase}"`);
  const start = window.start ?? EUROPE_PMC_DEFAULT_START;
  const end = window.end ?? today;
  return `((${phrases.join(' OR ')}) AND SRC:MED AND FIRST_PDATE:[${start} TO ${end}])`;
}

function mapAuthors(record: Json): string[] {
  const list = asObject(record.authorList);
  const authors = Array.isArray(list?.author) ? list.author : [];
  const names: string[] = [];
  for (const author of authors) {
    const item = asObject(author);
    const name = str(item?.fullName) ?? str(item?.collectiveName);
    if (name) names.push(name);
  }
  if (names.length > 0) return names;
  const authorString = str(record.authorString);
  if (!authorString) return [];
  return authorString
    .replace(/\.$/, '')
    .split(/,\s*/)
    .map((name) => name.trim())
    .filter((name) => name.length > 0);
}

function mapPublicationDate(record: Json): MappedDate | null {
  const first = str(record.firstPublicationDate);
  if (first) return parseSourceDate(first);
  const info = asObject(record.journalInfo);
  const year = str(info?.yearOfPublication) ?? str(record.pubYear);
  if (!year) return null;
  const month = typeof info?.monthOfPublication === 'number' ? info.monthOfPublication : null;
  if (month !== null && /^\d{4}$/.test(year)) {
    return parseSourceDate(`${year}-${String(month).padStart(2, '0')}`);
  }
  return parseSourceDate(year);
}

function mapTextLevel(record: Json, hasAbstract: boolean): TextLevel {
  const openAccess = record.isOpenAccess === 'Y';
  const fullTextAvailable = record.inEPMC === 'Y' || record.inPMC === 'Y';
  if (openAccess && fullTextAvailable) return 'open_access_full_text';
  return hasAbstract ? 'abstract' : 'title_only';
}

function onlyDate(value: unknown): string | null {
  const text = str(value);
  return text && /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
}

/** Maps one Europe PMC `core` result. Never throws: problems are left for validation to report. */
export function mapEuropePmcRecord(raw: unknown): MappedPublication {
  const record = asObject(raw) ?? {};
  const id = str(record.id);
  const source = str(record.source) ?? 'MED';
  const sourceRecordId = id ? `${source}:${id}` : null;
  const journalInfo = asObject(record.journalInfo);
  const journal = asObject(journalInfo?.journal);
  const journalTitle = cleanText(journal?.title);
  const issn = [str(journal?.issn), str(journal?.essn)].find(
    (value) => value && /^\d{4}-\d{3}[\dXx]$/.test(value),
  );
  const abstract = cleanText(record.abstractText);
  const pmid = str(record.pmid) ?? (source === 'MED' ? id : null);

  return {
    kind: 'publication',
    sourceRecordId,
    sourceUrl: id ? `https://europepmc.org/article/${source}/${id}` : null,
    sourceUpdatedOn: onlyDate(record.dateOfRevision) ?? onlyDate(record.firstIndexDate),
    identifiers: {
      pmid,
      pmcid: str(record.pmcid),
      doi: str(record.doi),
      europePmcId: sourceRecordId,
    },
    title: cleanText(record.title),
    authors: mapAuthors(record),
    journal: journalTitle ? { title: journalTitle, issn: issn ?? null } : null,
    publicationDate: mapPublicationDate(record),
    abstract,
    textLevel: mapTextLevel(record, abstract !== null),
  };
}

export function createEuropePmcAdapter(deps: AdapterDeps = {}): RecordAdapter<MappedPublication> {
  const now = deps.now ?? (() => new Date());
  const http = createHttpClient({
    fetch: deps.fetch,
    sleep: deps.sleep,
    userAgent: 'ResqynIngestion/0.1 (academic research prototype)',
    minIntervalMs: 350,
    timeoutMs: 120_000,
    maxRetries: 5,
    backoffBaseMs: 2000,
    onRetry: (info) =>
      deps.log?.(
        `[europe_pmc] retry ${info.attempt} in ${Math.round(info.waitMs / 1000)}s: ${info.reason}`,
      ),
  });

  return {
    source: 'europe_pmc',
    kind: 'publication',
    defaultWindow: () => ({ start: EUROPE_PMC_DEFAULT_START, end: toIsoDate(now()) }),
    buildQuery: (disease, window) => buildEuropePmcQuery(disease, window, toIsoDate(now())),
    map: mapEuropePmcRecord,

    async *fetchRecords(
      query: string,
      _window: ImportWindow,
      limit: number,
    ): AsyncGenerator<unknown> {
      const pageSize = Math.min(EUROPE_PMC_PAGE_SIZE, Math.max(1, limit));
      const seenCursors = new Set<string>();
      let cursor = '*';
      let yielded = 0;
      while (yielded < limit) {
        const url = new URL(EUROPE_PMC_SEARCH_URL);
        url.searchParams.set('query', query);
        url.searchParams.set('resultType', 'core');
        url.searchParams.set('format', 'json');
        url.searchParams.set('pageSize', String(pageSize));
        url.searchParams.set('cursorMark', cursor);
        seenCursors.add(cursor);

        const body = asObject(await http.getJson(url.toString()));
        const results = asObject(body?.resultList)?.result;
        if (!body || !Array.isArray(results)) {
          throw new HttpError(
            'Unexpected Europe PMC response: resultList.result is missing',
            null,
            url.toString(),
          );
        }
        for (const result of results) {
          if (yielded >= limit) return;
          yielded += 1;
          yield result;
        }
        const next = str(body.nextCursorMark);
        const hitCount =
          typeof body.hitCount === 'number' ? body.hitCount : Number.POSITIVE_INFINITY;
        if (results.length === 0 || next === null || seenCursors.has(next) || yielded >= hitCount)
          return;
        cursor = next;
      }
    },
  };
}
