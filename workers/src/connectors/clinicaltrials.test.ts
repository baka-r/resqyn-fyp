import { describe, expect, it } from 'vitest';
import { FABRY, fakeFetch, jsonResponse, loadFixture, noSleep } from '../testing/helpers.js';
import {
  buildClinicalTrialsCondition,
  createClinicalTrialsAdapter,
  mapClinicalTrialsStudy,
  mapPhases,
} from './clinicaltrials.js';

// Fixtures are real ClinicalTrials.gov API v2 responses (16 Dec 2026), requested with the same
// `fields` projection the importer uses.
interface Page {
  studies: Array<Record<string, unknown>>;
  nextPageToken?: string;
}
const page1 = loadFixture<Page>('clinicaltrials-page1.json');
const page2 = loadFixture<Page>('clinicaltrials-page2.json');
const page3 = loadFixture<Page>('clinicaltrials-page3-last.json');
const mixed = loadFixture<Page>('clinicaltrials-mixed.json');

function mapped(nct: string) {
  const study = mixed.studies.find(
    (s) =>
      (s.protocolSection as { identificationModule: { nctId: string } }).identificationModule
        .nctId === nct,
  );
  if (!study) throw new Error(`fixture study ${nct} not found`);
  return mapClinicalTrialsStudy(study);
}

async function collect(source: AsyncGenerator<unknown>): Promise<unknown[]> {
  const out: unknown[] = [];
  for await (const item of source) out.push(item);
  return out;
}

describe('buildClinicalTrialsCondition', () => {
  it('ORs the quoted name and reviewed synonyms', () => {
    expect(buildClinicalTrialsCondition(FABRY)).toBe(
      '("Fabry disease" OR "Fabry\'s disease" OR "Anderson-Fabry disease" OR "Alpha-galactosidase A deficiency")',
    );
  });
});

describe('mapPhases', () => {
  it.each([
    [undefined, 'UNKNOWN'],
    [null, 'UNKNOWN'],
    [[], 'UNKNOWN'],
    [['NA'], 'NA'],
    [['PHASE1'], 'PHASE1'],
    [['EARLY_PHASE1'], 'EARLY_PHASE1'],
    [['PHASE1', 'PHASE2'], 'PHASE1_PHASE2'],
    [['PHASE2', 'PHASE1'], 'PHASE1_PHASE2'],
    [['PHASE2', 'PHASE3'], 'PHASE2_PHASE3'],
  ])('maps %j to %s', (phases, expected) => {
    expect(mapPhases(phases)).toBe(expected);
  });

  it('does not guess for combinations that have no lookup value', () => {
    expect(mapPhases(['PHASE1', 'PHASE3'])).toBe('PHASE1_PHASE3');
  });
});

describe('mapClinicalTrialsStudy', () => {
  it('keeps "not applicable" (NA) and "not reported" (UNKNOWN) apart', () => {
    const notApplicable = mapped('NCT04073888');
    const notReported = mapped('NCT06052800');
    expect(notApplicable.phase).toBe('NA');
    expect(notReported.phase).toBe('UNKNOWN');
    expect(notApplicable.phase).not.toBe(notReported.phase);
  });

  it('maps a multi-phase study to the combined lookup code', () => {
    expect(mapped('NCT04519749').phase).toBe('PHASE1_PHASE2');
  });

  it('keeps status UNKNOWN as UNKNOWN', () => {
    const study = mapped('NCT05413876');
    expect(study.status).toBe('UNKNOWN');
    expect(study.status).not.toBe('COMPLETED');
    expect(study.phase).toBe('UNKNOWN');
  });

  it('derives date precision from the reported date', () => {
    const study = mapped('NCT04519749'); // start 2020-09-01, completion 2030-06 (estimated)
    expect(study.startDate).toMatchObject({ value: '2020-09-01', precision: 'day' });
    expect(study.completionDate).toMatchObject({ value: '2030-06-01', precision: 'month' });
    expect(mapped('NCT02798458').startDate).toMatchObject({
      value: '2016-05-01',
      precision: 'month',
    });
  });

  it('leaves dates null when the registry reports none', () => {
    const study = mapped('NCT01476163');
    expect(study.startDate).toBeNull();
    expect(study.completionDate).toBeNull();
    expect(study.status).toBe('AVAILABLE');
  });

  it('maps identifiers, title, type, conditions and provenance', () => {
    expect(mapped('NCT04073888')).toMatchObject({
      sourceRecordId: 'NCT04073888',
      nctId: 'NCT04073888',
      sourceUrl: 'https://clinicaltrials.gov/study/NCT04073888',
      sourceUpdatedOn: '2026-06-18',
      title: 'Study of the Spermatic Characteristics of Patients With Fabry Disease',
      studyType: 'INTERVENTIONAL',
      conditions: ['Fabry Disease'],
    });
  });

  it('falls back to the official title and to UNKNOWN for a missing type', () => {
    const study = mapClinicalTrialsStudy({
      protocolSection: {
        identificationModule: { nctId: 'NCT00000001', officialTitle: 'Official only' },
      },
    });
    expect(study).toMatchObject({
      title: 'Official only',
      studyType: 'UNKNOWN',
      phase: 'UNKNOWN',
      status: 'UNKNOWN',
      conditions: [],
    });
  });

  it('does not throw on an empty record', () => {
    expect(mapClinicalTrialsStudy({})).toMatchObject({ sourceRecordId: null, title: null });
  });
});

describe('ClinicalTrials.gov paging', () => {
  const router = (url: URL): Response => {
    const token = url.searchParams.get('pageToken');
    if (token === null) return jsonResponse(page1);
    if (token === page1.nextPageToken) return jsonResponse(page2);
    if (token === page2.nextPageToken) return jsonResponse(page3);
    throw new Error(`unexpected token ${token}`);
  };
  const build = (handler = router) => {
    const { fetch, requests } = fakeFetch(handler);
    return { adapter: createClinicalTrialsAdapter({ fetch, sleep: noSleep }), requests };
  };
  const none = { start: null, end: null };

  it('follows nextPageToken until the last page and projects the fields', async () => {
    const { adapter, requests } = build();
    const records = await collect(adapter.fetchRecords('("Fabry disease")', none, 1000));
    expect(records).toHaveLength(
      page1.studies.length + page2.studies.length + page3.studies.length,
    );
    expect(requests).toHaveLength(3);
    const first = requests[0]?.url.searchParams;
    expect(first?.get('query.cond')).toBe('("Fabry disease")');
    expect(first?.get('countTotal')).toBe('true');
    expect(first?.get('fields')).toContain('protocolSection.designModule.phases');
    expect(first?.get('fields')).not.toContain('eligibilityModule');
    expect(requests[1]?.url.searchParams.get('pageToken')).toBe(page1.nextPageToken);
    expect(requests[1]?.url.searchParams.get('countTotal')).toBeNull();
  });

  it('stops at the record limit', async () => {
    const { adapter, requests } = build();
    const records = await collect(adapter.fetchRecords('c', none, 7));
    expect(records).toHaveLength(7);
    expect(requests).toHaveLength(2);
  });

  it('adds a last-update filter only when a window is given', async () => {
    const { adapter, requests } = build(() => jsonResponse(page3));
    await collect(adapter.fetchRecords('c', none, 10));
    await collect(adapter.fetchRecords('c', { start: '2024-01-01', end: null }, 10));
    expect(requests[0]?.url.searchParams.get('filter.advanced')).toBeNull();
    expect(requests[1]?.url.searchParams.get('filter.advanced')).toBe(
      'AREA[LastUpdatePostDate]RANGE[2024-01-01,MAX]',
    );
  });

  it('retries 429 and waits as long as Retry-After asks', async () => {
    const sleeps: number[] = [];
    let calls = 0;
    const { fetch } = fakeFetch(() => {
      calls += 1;
      return calls === 1
        ? new Response('', { status: 429, headers: { 'retry-after': '30' } })
        : jsonResponse(page3);
    });
    const adapter = createClinicalTrialsAdapter({
      fetch,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    await collect(adapter.fetchRecords('c', none, 10));
    expect(calls).toBe(2);
    expect(sleeps).toContain(30_000);
  });
});
