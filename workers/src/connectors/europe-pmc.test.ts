import { describe, expect, it } from 'vitest';
import { FABRY, fakeFetch, jsonResponse, loadFixture, noSleep } from '../testing/helpers.js';
import { buildEuropePmcQuery, createEuropePmcAdapter, mapEuropePmcRecord } from './europe-pmc.js';

// Fixtures are real Europe PMC responses (16 Dec 2026) for Fabry disease; bulky fields that are not
// mapped (full-text links, grants, MeSH lists, author affiliations) were removed to keep them small.
interface Page {
  hitCount: number;
  nextCursorMark?: string;
  resultList: { result: Array<Record<string, unknown>> };
}
const page1 = loadFixture<Page>('europe-pmc-page1.json');
const page2 = loadFixture<Page>('europe-pmc-page2-last.json');

function byId(id: string): Record<string, unknown> {
  const found = [...page1.resultList.result, ...page2.resultList.result].find((r) => r.id === id);
  if (!found) throw new Error(`fixture record ${id} not found`);
  return found;
}

function adapter(handler: Parameters<typeof fakeFetch>[0]) {
  const { fetch, requests } = fakeFetch(handler);
  return {
    adapter: createEuropePmcAdapter({
      fetch,
      sleep: noSleep,
      now: () => new Date('2026-12-16T10:00:00Z'),
    }),
    requests,
  };
}

async function collect(source: AsyncGenerator<unknown>): Promise<unknown[]> {
  const out: unknown[] = [];
  for await (const item of source) out.push(item);
  return out;
}

describe('buildEuropePmcQuery', () => {
  it('combines the name and reviewed synonyms with the MEDLINE source and the date window', () => {
    expect(buildEuropePmcQuery(FABRY, { start: null, end: null }, '2026-12-16')).toBe(
      '(("Fabry disease" OR "Fabry\'s disease" OR "Anderson-Fabry disease" OR "Alpha-galactosidase A deficiency")' +
        ' AND SRC:MED AND FIRST_PDATE:[2020-01-01 TO 2026-12-16])',
    );
  });

  it('uses the window of the job and drops quote characters from phrases', () => {
    const query = buildEuropePmcQuery(
      { ...FABRY, synonyms: ['bad "quote"'] },
      { start: '2024-01-01', end: '2024-12-31' },
      '2026-12-16',
    );
    expect(query).toContain('"bad  quote"');
    expect(query).toContain('FIRST_PDATE:[2024-01-01 TO 2024-12-31]');
  });
});

describe('mapEuropePmcRecord', () => {
  it('maps identifiers, journal, authors, date and provenance of an abstract-only record', () => {
    const mapped = mapEuropePmcRecord(byId('43058399'));
    expect(mapped).toMatchObject({
      kind: 'publication',
      sourceRecordId: 'MED:43058399',
      sourceUrl: 'https://europepmc.org/article/MED/43058399',
      sourceUpdatedOn: '2026-11-19',
      identifiers: {
        pmid: '43058399',
        pmcid: null,
        doi: '10.1186/s41824-026-00337-0',
        europePmcId: 'MED:43058399',
      },
      journal: { title: 'EJNMMI reports', issn: '3005-074X' },
      publicationDate: { value: '2026-11-20', precision: 'day' },
      textLevel: 'abstract',
    });
    expect(mapped.title).toMatch(/^⁶⁸Ga-FAPI PET\/CT in cardiac Anderson-Fabry disease/);
    expect(mapped.authors.slice(0, 2)).toEqual(['Fortuna I', 'Soeiro P']);
    expect(mapped.authors).toHaveLength(10);
    expect(mapped.abstract).toMatch(/^Anderson-Fabry disease \(AFD\)/);
  });

  it('gives title_only when there is no abstract and no open full text', () => {
    const mapped = mapEuropePmcRecord(byId('43164150'));
    expect(mapped.abstract).toBeNull();
    expect(mapped.textLevel).toBe('title_only');
  });

  it('gives open_access_full_text for an open access record that is in PMC', () => {
    const mapped = mapEuropePmcRecord(byId('43169453'));
    expect(mapped.identifiers.pmcid).toBe('PMC13854062');
    expect(mapped.textLevel).toBe('open_access_full_text');
    expect(mapped.abstract).not.toBeNull(); // the abstract is kept as well
  });

  it('keeps an open access record without abstract at the full text level and stores no abstract', () => {
    const mapped = mapEuropePmcRecord(byId('43123526'));
    expect(mapped.textLevel).toBe('open_access_full_text');
    expect(mapped.abstract).toBeNull();
  });

  it('does not claim full text when the record is open access but not in Europe PMC or PMC', () => {
    const base = byId('43169453');
    expect(mapEuropePmcRecord({ ...base, inEPMC: 'N', inPMC: 'N' }).textLevel).toBe('abstract');
    expect(mapEuropePmcRecord({ ...base, isOpenAccess: 'N' }).textLevel).toBe('abstract');
  });

  it('derives month and year precision when there is no first publication date', () => {
    const base = { ...byId('43058399'), firstPublicationDate: undefined };
    expect(mapEuropePmcRecord(base).publicationDate).toMatchObject({
      value: '2026-11-01',
      precision: 'month',
    });
    const yearOnly = { ...base, journalInfo: { journal: { title: 'J' } }, pubYear: '2019' };
    expect(mapEuropePmcRecord(yearOnly).publicationDate).toMatchObject({
      value: '2019-01-01',
      precision: 'year',
    });
    const none = { ...yearOnly, pubYear: undefined };
    expect(mapEuropePmcRecord(none).publicationDate).toBeNull();
  });

  it('removes markup from titles and abstracts', () => {
    const mapped = mapEuropePmcRecord({
      ...byId('43058399'),
      title: 'Gene <i>GLA</i> variants &amp; outcomes',
      abstractText: '<h4>Aim</h4><p>To study <sup>2</sup>H labelling.</p>',
    });
    expect(mapped.title).toBe('Gene GLA variants & outcomes');
    expect(mapped.abstract).toBe('Aim To study 2H labelling.');
  });

  it('falls back to authorString when there is no author list and ignores a bad ISSN', () => {
    const mapped = mapEuropePmcRecord({
      ...byId('43058399'),
      authorList: undefined,
      authorString: 'Smith A, Jones B-C.',
      journalInfo: { journal: { title: 'J', issn: 'bad', essn: '1234-567X' } },
    });
    expect(mapped.authors).toEqual(['Smith A', 'Jones B-C']);
    expect(mapped.journal).toEqual({ title: 'J', issn: '1234-567X' });
  });

  it('does not throw on an empty or malformed record', () => {
    expect(mapEuropePmcRecord({})).toMatchObject({
      sourceRecordId: null,
      title: null,
      textLevel: 'title_only',
    });
    expect(mapEuropePmcRecord(null)).toMatchObject({ sourceRecordId: null });
  });
});

describe('EuropePmc paging', () => {
  const router = (url: URL): Response => {
    const cursor = url.searchParams.get('cursorMark');
    if (cursor === '*') return jsonResponse(page1);
    if (cursor === page1.nextCursorMark) return jsonResponse(page2);
    throw new Error(`unexpected cursor ${cursor}`);
  };

  it('follows nextCursorMark until it is absent', async () => {
    const { adapter: europePmc, requests } = adapter(router);
    const records = await collect(europePmc.fetchRecords('q', { start: null, end: null }, 1000));
    expect(records).toHaveLength(page1.resultList.result.length + page2.resultList.result.length);
    expect(requests).toHaveLength(2);
    const first = requests[0]?.url.searchParams;
    expect(first?.get('resultType')).toBe('core');
    expect(first?.get('format')).toBe('json');
    expect(first?.get('query')).toBe('q');
    expect(first?.get('pageSize')).toBe('100');
    expect(requests[0]?.headers['User-Agent']).toMatch(/^ResqynIngestion/);
    expect(requests[0]?.headers['User-Agent']).not.toMatch(/@/);
  });

  it('stops at the record limit without asking for another page', async () => {
    const { adapter: europePmc, requests } = adapter(router);
    const records = await collect(europePmc.fetchRecords('q', { start: null, end: null }, 2));
    expect(records).toHaveLength(2);
    expect(requests).toHaveLength(1);
    expect(requests[0]?.url.searchParams.get('pageSize')).toBe('2');
  });

  it('stops when the server repeats the cursor it was given', async () => {
    const { adapter: europePmc, requests } = adapter(() =>
      jsonResponse({ ...page1, nextCursorMark: '*' }),
    );
    const records = await collect(europePmc.fetchRecords('q', { start: null, end: null }, 1000));
    expect(records).toHaveLength(page1.resultList.result.length);
    expect(requests).toHaveLength(1);
  });

  it('fails clearly when the response has no result list', async () => {
    const { adapter: europePmc } = adapter(() => jsonResponse({ errCode: 400, errMsg: 'bad' }));
    await expect(
      collect(europePmc.fetchRecords('q', { start: null, end: null }, 10)),
    ).rejects.toThrow(/resultList/);
  });

  it('uses today as the default window end', () => {
    const { adapter: europePmc } = adapter(() => jsonResponse(page2));
    expect(europePmc.defaultWindow()).toEqual({ start: '2020-01-01', end: '2026-12-16' });
  });
});
