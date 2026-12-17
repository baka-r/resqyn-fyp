import { describe, expect, it } from 'vitest';
import { createClinicalTrialsAdapter } from '../connectors/clinicaltrials.js';
import { createEuropePmcAdapter, mapEuropePmcRecord } from '../connectors/europe-pmc.js';
import {
  FABRY,
  GAUCHER,
  fakeFetch,
  jsonResponse,
  loadFixture,
  noSleep,
} from '../testing/helpers.js';
import { MemoryImportStore } from '../testing/memory-store.js';
import { createSourceConnector } from './connector.js';
import { contentHashOf, runImport } from './run-import.js';

const NOW = new Date('2026-12-16T10:00:00Z');
const epmcPage1 = loadFixture<{
  nextCursorMark: string;
  resultList: { result: Array<Record<string, unknown>> };
}>('europe-pmc-page1.json');
const epmcPage2 = loadFixture<{ resultList: { result: Array<Record<string, unknown>> } }>(
  'europe-pmc-page2-last.json',
);
const malformedEpmc = loadFixture('malformed-europe-pmc.json');
const malformedCt = loadFixture('malformed-clinicaltrials.json');
const ctPage1 = loadFixture<{ nextPageToken: string; studies: unknown[] }>(
  'clinicaltrials-page1.json',
);
const ctPage2 = loadFixture<{ nextPageToken: string; studies: unknown[] }>(
  'clinicaltrials-page2.json',
);
const ctPage3 = loadFixture<{ studies: unknown[] }>('clinicaltrials-page3-last.json');

function epmc(handler: Parameters<typeof fakeFetch>[0]) {
  const { fetch } = fakeFetch(handler);
  return createEuropePmcAdapter({ fetch, sleep: noSleep, now: () => NOW });
}
function ct(handler: Parameters<typeof fakeFetch>[0]) {
  const { fetch } = fakeFetch(handler);
  return createClinicalTrialsAdapter({ fetch, sleep: noSleep });
}
const epmcPaged = (url: URL) =>
  jsonResponse(url.searchParams.get('cursorMark') === '*' ? epmcPage1 : epmcPage2);
const ctPaged = (url: URL) => {
  const token = url.searchParams.get('pageToken');
  return jsonResponse(
    token === null ? ctPage1 : token === ctPage1.nextPageToken ? ctPage2 : ctPage3,
  );
};
const newStore = () => new MemoryImportStore([FABRY, GAUCHER]);
const request = (maxRecords = 1000) => ({ diseaseSlug: 'fabry-disease', maxRecords });

describe('runImport: Europe PMC', () => {
  it('imports the fixture pages, keeps fetched = valid + invalid and links by title', async () => {
    const store = newStore();
    const summary = await runImport({ store, adapter: epmc(epmcPaged), now: () => NOW }, request());
    const total = epmcPage1.resultList.result.length + epmcPage2.resultList.result.length;
    // One record (43164150) is on both fixture pages: the second sighting is an unchanged record.
    expect(summary).toMatchObject({
      status: 'succeeded',
      fetched: total,
      valid: total,
      invalid: 0,
      created: total - 1,
      unchanged: 1,
    });
    expect(summary.fetched).toBe(summary.valid + summary.invalid);
    const links = store.published().map((entry) => entry.link?.reviewStatus);
    expect(links).toContain('approved');
    expect(links).toContain('needs_review');
    const run = store.runs[0];
    expect(run?.start.window).toEqual({ start: '2020-01-01', end: '2026-12-16' });
    expect(run?.start.queryText).toContain('SRC:MED');
    expect(run?.finish).toMatchObject({
      status: 'succeeded',
      fetched: total,
      valid: total,
      invalid: 0,
    });
  });

  it('is idempotent: a second run creates nothing and counts unchanged records as valid', async () => {
    const store = newStore();
    const deps = { store, adapter: epmc(epmcPaged), now: () => NOW };
    const first = await runImport(deps, request());
    const second = await runImport(deps, request());
    expect(store.records.size).toBe(first.created);
    expect(second).toMatchObject({
      created: 0,
      updated: 0,
      unchanged: first.valid,
      valid: first.valid,
      invalid: 0,
      status: 'succeeded',
    });
  });

  it('updates a record whose content changed and keeps the old hash in its history', async () => {
    const store = newStore();
    await runImport({ store, adapter: epmc(epmcPaged), now: () => NOW }, request());
    const changed = structuredClone(epmcPage2);
    const first = changed.resultList.result[0];
    if (!first) throw new Error('fixture is empty');
    first.title = `${String(first.title)} (corrected)`;
    const adapter = epmc((url) =>
      jsonResponse(url.searchParams.get('cursorMark') === '*' ? epmcPage1 : changed),
    );
    const second = await runImport({ store, adapter, now: () => NOW }, request());
    expect(second).toMatchObject({ created: 0, updated: 1, status: 'succeeded' });
    const entry = store.records.get(`europe_pmc/MED:${String(first.id)}`);
    expect(entry?.history).toHaveLength(2);
  });

  it('never publishes invalid records: they become rejected stubs or only error rows', async () => {
    const store = newStore();
    const adapter = epmc(() => jsonResponse(malformedEpmc));
    const summary = await runImport({ store, adapter, now: () => NOW }, request());
    expect(summary).toMatchObject({ fetched: 10, valid: 1, invalid: 9, status: 'partial' });
    expect(summary.fetched).toBe(summary.valid + summary.invalid);

    expect(store.published().map((e) => e.record.sourceRecordId)).toEqual(['MED:99990001']);
    // Records with a title are kept as rejected stubs; the ones without a title (99990002, 99990009)
    // and the one without a source id only produce error rows.
    expect(store.rejected()).toHaveLength(6);
    const stubIds = store.rejected().map((e) => e.record.sourceRecordId);
    expect(stubIds).not.toContain('MED:99990002');
    expect(stubIds).not.toContain('MED:99990009');
    for (const stub of store.rejected()) expect(stub.link).toBeNull();

    const codes = new Set(store.errors.map((e) => e.code));
    expect(codes).toEqual(
      new Set([
        'PUB_TITLE_MISSING',
        'PUB_PMID_INVALID',
        'PUB_PMCID_INVALID',
        'PUB_DOI_INVALID',
        'PUB_DATE_INVALID',
        'PUB_DATE_IN_FUTURE',
        'PUB_NO_IDENTIFIER',
        'SOURCE_RECORD_ID_MISSING',
      ]),
    );
    const titleError = store.errors.find(
      (e) => e.code === 'PUB_TITLE_MISSING' && e.sourceRecordRef === 'MED:99990002',
    );
    expect(titleError?.rawPayload).toMatchObject({ id: '99990002', pmid: '99990002' }); // raw source record kept
    expect(store.runs[0]?.finish).toMatchObject({
      status: 'partial',
      fetched: 10,
      valid: 1,
      invalid: 9,
    });
  });

  it('does not unpublish a good record when a later version of it is invalid', async () => {
    const store = newStore();
    const good = structuredClone(malformedEpmc) as {
      resultList: { result: Array<Record<string, unknown>> };
    };
    await runImport({ store, adapter: epmc(() => jsonResponse(good)), now: () => NOW }, request());
    const bad = structuredClone(good);
    const control = bad.resultList.result[0];
    if (!control) throw new Error('fixture is empty');
    control.doi = 'broken';
    await runImport({ store, adapter: epmc(() => jsonResponse(bad)), now: () => NOW }, request());
    expect(store.records.get('europe_pmc/MED:99990001')).toMatchObject({ status: 'published' });
  });

  it('fails the run on a fetch error but still writes the counts of the records already stored', async () => {
    const store = newStore();
    const adapter = epmc((url) => {
      if (url.searchParams.get('cursorMark') === '*') return jsonResponse(epmcPage1);
      return new Response('', { status: 400 }); // not retried: the run fails after page 1
    });
    const summary = await runImport({ store, adapter, now: () => NOW }, request());
    const stored = epmcPage1.resultList.result.length;
    expect(summary).toMatchObject({ status: 'failed', fetched: stored, valid: stored, invalid: 0 });
    expect(summary.errorSummary).toMatch(/HTTP 400/);
    expect(store.runs[0]?.finish).toMatchObject({
      status: 'failed',
      fetched: stored,
      valid: stored,
    });
  });

  it('fails the run when the database fails, with consistent counts', async () => {
    const store = newStore();
    store.failOnSourceRecord = 'MED:43164150';
    const summary = await runImport({ store, adapter: epmc(epmcPaged), now: () => NOW }, request());
    expect(summary.status).toBe('failed');
    expect(summary.errorSummary).toMatch(/simulated database failure/);
    expect(summary.fetched).toBe(summary.valid + summary.invalid);
    expect(summary.fetched).toBe(1);
  });

  it('honours maxRecords', async () => {
    const store = newStore();
    const summary = await runImport(
      { store, adapter: epmc(epmcPaged), now: () => NOW },
      request(4),
    );
    expect(summary.fetched).toBe(4);
    expect(store.records.size).toBe(4);
  });

  it('rejects an unknown disease before starting a run', async () => {
    const store = newStore();
    await expect(
      runImport({ store, adapter: epmc(epmcPaged) }, { diseaseSlug: 'nope', maxRecords: 1 }),
    ).rejects.toThrow(/Unknown disease/);
    expect(store.runs).toHaveLength(0);
  });
});

describe('runImport: ClinicalTrials.gov', () => {
  it('imports the paged fixtures; UNKNOWN status and NA phase survive as they are', async () => {
    const store = newStore();
    const summary = await runImport({ store, adapter: ct(ctPaged), now: () => NOW }, request());
    expect(summary).toMatchObject({ status: 'succeeded', invalid: 0 });
    expect(summary.fetched).toBe(
      ctPage1.studies.length + ctPage2.studies.length + ctPage3.studies.length,
    );
    const phases = new Set(
      store.published().map((e) => (e.record.kind === 'study' ? e.record.phase : '')),
    );
    expect(phases.has('NA')).toBe(true);
    expect(store.published().every((e) => e.link?.reviewStatus === 'approved')).toBe(true);
    expect(store.runs[0]?.start.window).toEqual({ start: null, end: null });
  });

  it('keeps invalid studies out of the published set', async () => {
    const store = newStore();
    const summary = await runImport(
      { store, adapter: ct(() => jsonResponse(malformedCt)), now: () => NOW },
      request(),
    );
    expect(summary).toMatchObject({ fetched: 10, valid: 1, invalid: 9, status: 'partial' });
    expect(store.published().map((e) => e.record.sourceRecordId)).toEqual(['NCT99990001']);
    const codes = new Set(store.errors.map((e) => e.code));
    for (const code of [
      'STUDY_NCT_INVALID',
      'STUDY_TITLE_MISSING',
      'STUDY_PHASE_UNKNOWN_VALUE',
      'STUDY_STATUS_UNKNOWN_VALUE',
      'STUDY_TYPE_UNKNOWN_VALUE',
      'STUDY_DATE_INVALID',
      'STUDY_COMPLETION_BEFORE_START',
      'SOURCE_RECORD_ID_MISSING',
    ]) {
      expect(codes.has(code)).toBe(true);
    }
  });
});

describe('contentHashOf', () => {
  const record = mapEuropePmcRecord(epmcPage1.resultList.result[0]);

  it('is stable for the same content and ignores the source revision date', () => {
    expect(contentHashOf(record)).toBe(contentHashOf(structuredClone(record)));
    expect(contentHashOf({ ...record, sourceUpdatedOn: '2030-01-01' })).toBe(contentHashOf(record));
    expect(contentHashOf(record)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('changes when mapped content changes', () => {
    expect(contentHashOf({ ...record, title: 'Another title' })).not.toBe(contentHashOf(record));
    expect(contentHashOf({ ...record, abstract: null })).not.toBe(contentHashOf(record));
  });
});

describe('createSourceConnector', () => {
  it('imports one disease for a job with diseaseSlug', async () => {
    const store = newStore();
    const connector = createSourceConnector({ store, adapter: epmc(epmcPaged), now: () => NOW });
    const result = await connector.run({
      source: 'europe_pmc',
      query: 'x',
      diseaseSlug: 'fabry-disease',
      maxRecords: 5,
    });
    expect(result).toEqual({ fetched: 5, valid: 5, invalid: 0 });
    expect(store.runs).toHaveLength(1);
  });

  it('loops over all pilot diseases without diseaseSlug and shares maxRecords', async () => {
    const store = newStore();
    const connector = createSourceConnector({ store, adapter: epmc(epmcPaged), now: () => NOW });
    // The fixture has 16 records: Fabry takes all of them, Gaucher gets the 4 that are left of the cap.
    const result = await connector.run({ source: 'europe_pmc', query: 'x', maxRecords: 20 });
    expect(store.runs.map((r) => r.start.disease.slug)).toEqual([
      'fabry-disease',
      'gaucher-disease',
    ]);
    expect(store.runs.map((r) => r.finish?.fetched)).toEqual([16, 4]);
    expect(result).toEqual({ fetched: 20, valid: 20, invalid: 0 });
  });

  it('throws when a run failed so the queue marks the job failed', async () => {
    const store = newStore();
    const adapter = epmc(() => new Response('', { status: 400 }));
    const connector = createSourceConnector({ store, adapter, now: () => NOW });
    await expect(
      connector.run({ source: 'europe_pmc', query: 'x', diseaseSlug: 'fabry-disease' }),
    ).rejects.toThrow(/Import failed/);
  });
});
