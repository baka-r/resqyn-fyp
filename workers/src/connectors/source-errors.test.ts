import { describe, expect, it } from 'vitest';
import { FABRY, fakeFetch, jsonResponse, loadFixture, noSleep } from '../testing/helpers.js';
import {
  mapClinicalTrialsStudy,
  mapPhases,
  createClinicalTrialsAdapter,
} from './clinicaltrials.js';
import { buildEuropePmcQuery, createEuropePmcAdapter, mapEuropePmcRecord } from './europe-pmc.js';

// How both importers behave when a source answers badly or leaves fields out. The good pages are the
// recorded responses in test-fixtures; the failures are built on top of them.
interface PublicationPage {
  hitCount: number;
  nextCursorMark?: string;
  resultList: { result: Array<Record<string, unknown>> };
}
interface StudyPage {
  studies: Array<Record<string, unknown>>;
  nextPageToken?: string;
}
const publications = loadFixture<PublicationPage>('europe-pmc-page1.json');
const studies = loadFixture<StudyPage>('clinicaltrials-page1.json');
const none = { start: null, end: null };

async function collect(source: AsyncGenerator<unknown>): Promise<unknown[]> {
  const out: unknown[] = [];
  for await (const item of source) out.push(item);
  return out;
}

function europePmc(handler: Parameters<typeof fakeFetch>[0]) {
  const { fetch, requests } = fakeFetch(handler);
  const log: string[] = [];
  const adapter = createEuropePmcAdapter({ fetch, sleep: noSleep, log: (line) => log.push(line) });
  return { adapter, requests, log };
}

function clinicalTrials(handler: Parameters<typeof fakeFetch>[0]) {
  const { fetch, requests } = fakeFetch(handler);
  return { adapter: createClinicalTrialsAdapter({ fetch, sleep: noSleep }), requests };
}

describe('Europe PMC importer when the source misbehaves', () => {
  it('retries a 503 and then returns the records', async () => {
    const lastPage = { ...publications, nextCursorMark: undefined };
    const { adapter, requests, log } = europePmc((_url, call) =>
      call === 1 ? new Response('', { status: 503 }) : jsonResponse(lastPage),
    );
    const records = await collect(adapter.fetchRecords('q', none, 1000));
    expect(records).toHaveLength(publications.resultList.result.length);
    expect(requests).toHaveLength(2);
    expect(log[0]).toMatch(/retry 1 .*HTTP 503/);
  });

  it('gives up after six attempts when the server keeps failing', async () => {
    const { adapter, requests } = europePmc(() => new Response('', { status: 500 }));
    await expect(collect(adapter.fetchRecords('q', none, 10))).rejects.toThrow(
      /gave up after 6 attempts/,
    );
    expect(requests).toHaveLength(6);
  });

  it('does not retry a rejected query', async () => {
    const { adapter, requests } = europePmc(() => new Response('', { status: 400 }));
    await expect(collect(adapter.fetchRecords('q', none, 10))).rejects.toThrow(/HTTP 400/);
    expect(requests).toHaveLength(1);
  });

  it('stops on an empty page even if another cursor is offered', async () => {
    const { adapter, requests } = europePmc(() =>
      jsonResponse({ hitCount: 50, nextCursorMark: 'more', resultList: { result: [] } }),
    );
    expect(await collect(adapter.fetchRecords('q', none, 10))).toEqual([]);
    expect(requests).toHaveLength(1);
  });

  it('stops once every counted record has arrived', async () => {
    const hitCount = publications.resultList.result.length;
    const { adapter, requests } = europePmc(() =>
      jsonResponse({ ...publications, hitCount, nextCursorMark: 'more' }),
    );
    expect(await collect(adapter.fetchRecords('q', none, 1000))).toHaveLength(hitCount);
    expect(requests).toHaveLength(1);
  });

  it('names a group author and takes the update date from what is present', () => {
    const base = publications.resultList.result[0] as Record<string, unknown>;
    const group = mapEuropePmcRecord({
      ...base,
      authorList: { author: [{ collectiveName: 'Fabry Registry Group' }] },
      dateOfRevision: undefined,
      firstIndexDate: '2026-10-02',
    });
    expect(group.authors).toEqual(['Fabry Registry Group']);
    expect(group.sourceUpdatedOn).toBe('2026-10-02');
    const undated = mapEuropePmcRecord({
      ...base,
      dateOfRevision: undefined,
      firstIndexDate: undefined,
    });
    expect(undated.sourceUpdatedOn).toBeNull();
  });

  it('asks for a name only once when a synonym repeats it', () => {
    const query = buildEuropePmcQuery(
      { ...FABRY, synonyms: ['Fabry disease'] },
      none,
      '2026-12-16',
    );
    expect(query.match(/"Fabry disease"/g)).toHaveLength(1);
  });
});

describe('ClinicalTrials.gov importer when the source misbehaves', () => {
  it('retries a 502 and then returns the studies', async () => {
    const lastPage = { studies: studies.studies };
    const { adapter, requests } = clinicalTrials((_url, call) =>
      call === 1 ? new Response('', { status: 502 }) : jsonResponse(lastPage),
    );
    expect(await collect(adapter.fetchRecords('c', none, 1000))).toHaveLength(
      studies.studies.length,
    );
    expect(requests).toHaveLength(2);
  });

  it('fails clearly when the response has no study list', async () => {
    const { adapter } = clinicalTrials(() => jsonResponse({ message: 'maintenance' }));
    await expect(collect(adapter.fetchRecords('c', none, 10))).rejects.toThrow(
      /studies is missing/,
    );
  });

  it('stops when the server repeats a page token', async () => {
    const { adapter, requests } = clinicalTrials(() =>
      jsonResponse({ studies: studies.studies, nextPageToken: 'same' }),
    );
    await collect(adapter.fetchRecords('c', none, 1000));
    expect(requests).toHaveLength(2);
  });

  it('filters by an end date alone', async () => {
    const { adapter, requests } = clinicalTrials(() => jsonResponse({ studies: [] }));
    await collect(adapter.fetchRecords('c', { start: null, end: '2024-12-31' }, 10));
    expect(requests[0]?.url.searchParams.get('filter.advanced')).toBe(
      'AREA[LastUpdatePostDate]RANGE[MIN,2024-12-31]',
    );
  });

  it('drops blank and repeated conditions and repeated phases', () => {
    const study = mapClinicalTrialsStudy({
      protocolSection: {
        identificationModule: { nctId: 'NCT00000002', briefTitle: 'Study' },
        conditionsModule: { conditions: ['Fabry Disease', ' ', 'Fabry Disease'] },
      },
    });
    expect(study.conditions).toEqual(['Fabry Disease']);
    expect(mapPhases(['phase2', ' PHASE2 '])).toBe('PHASE2');
  });
});
