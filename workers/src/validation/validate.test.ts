import { describe, expect, it } from 'vitest';
import { mapClinicalTrialsStudy } from '../connectors/clinicaltrials.js';
import { mapEuropePmcRecord } from '../connectors/europe-pmc.js';
import { loadFixture } from '../testing/helpers.js';
import { ALL_ERROR_CODES, PUBLICATION_ERROR_CODES, STUDY_ERROR_CODES } from './codes.js';
import { validatePublication, validateStudy } from './validate.js';

const NOW = new Date('2026-12-16T10:00:00Z');

const publications = loadFixture<{ resultList: { result: Array<Record<string, unknown>> } }>(
  'malformed-europe-pmc.json',
).resultList.result;
const studies = loadFixture<{ studies: Array<Record<string, unknown>> }>(
  'malformed-clinicaltrials.json',
).studies;

function publicationCodes(id: string): string[] {
  const raw =
    publications.find((r) => r.id === id) ??
    publications.find((r) => r.id === undefined && id === 'no-id');
  if (!raw) throw new Error(`no malformed publication ${id}`);
  const result = validatePublication(mapEuropePmcRecord(raw), NOW);
  return result.ok ? [] : result.issues.map((i) => i.code).sort();
}

function studyCodes(nct: string): string[] {
  const raw = studies.find((s) => {
    const id = (s.protocolSection as { identificationModule: { nctId?: string } })
      .identificationModule.nctId;
    return id === nct || (id === undefined && nct === 'no-id');
  });
  if (!raw) throw new Error(`no malformed study ${nct}`);
  const result = validateStudy(mapClinicalTrialsStudy(raw));
  return result.ok ? [] : result.issues.map((i) => i.code).sort();
}

describe('publication validation', () => {
  it('accepts the valid control record', () => {
    expect(publicationCodes('99990001')).toEqual([]);
  });

  it.each([
    ['99990002', ['PUB_TITLE_MISSING']],
    ['99990003', ['PUB_PMID_INVALID']],
    ['99990004', ['PUB_PMCID_INVALID']],
    ['99990005', ['PUB_DOI_INVALID']],
    ['99990006', ['PUB_DATE_INVALID']],
    ['99990007', ['PUB_DATE_IN_FUTURE']],
    ['PPR99990008', ['PUB_NO_IDENTIFIER']],
    ['no-id', ['SOURCE_RECORD_ID_MISSING']],
  ])('reports one stable code for fixture %s', (id, expected) => {
    expect(publicationCodes(id)).toEqual(expected);
  });

  it('reports every problem of a record, not only the first', () => {
    expect(publicationCodes('99990009')).toEqual([
      'PUB_DATE_IN_FUTURE',
      'PUB_DOI_INVALID',
      'PUB_TITLE_MISSING',
    ]);
  });

  it('carries the field and a readable message with each issue', () => {
    const result = validatePublication(
      mapEuropePmcRecord(publications.find((r) => r.id === '99990003')),
      NOW,
    );
    expect(result).toMatchObject({
      ok: false,
      issues: [{ code: 'PUB_PMID_INVALID', field: 'identifiers.pmid' }],
    });
  });

  it('does not treat a date as future on the day itself and accepts partial dates', () => {
    const base = mapEuropePmcRecord(publications.find((r) => r.id === '99990001'));
    const dated = (raw: string, value: string, precision: 'day' | 'month' | 'year') =>
      validatePublication({ ...base, publicationDate: { raw, value, precision } }, NOW);
    expect(dated('2026-12-16', '2026-12-16', 'day').ok).toBe(true);
    expect(dated('2026-12-17', '2026-12-17', 'day').ok).toBe(false);
    expect(dated('2020', '2020-01-01', 'year').ok).toBe(true);
  });

  it('allows a record without a date', () => {
    const base = mapEuropePmcRecord(publications.find((r) => r.id === '99990001'));
    expect(validatePublication({ ...base, publicationDate: null }, NOW).ok).toBe(true);
  });
});

describe('study validation', () => {
  it('accepts the valid control record', () => {
    expect(studyCodes('NCT99990001')).toEqual([]);
  });

  it.each([
    ['NCT123', ['STUDY_NCT_INVALID']],
    ['NCT99990003', ['STUDY_TITLE_MISSING']],
    ['NCT99990004', ['STUDY_PHASE_UNKNOWN_VALUE']],
    ['NCT99990005', ['STUDY_STATUS_UNKNOWN_VALUE']],
    ['NCT99990006', ['STUDY_TYPE_UNKNOWN_VALUE']],
    ['NCT99990007', ['STUDY_DATE_INVALID']],
    ['NCT99990008', ['STUDY_COMPLETION_BEFORE_START']],
    ['no-id', ['SOURCE_RECORD_ID_MISSING', 'STUDY_NCT_INVALID']],
  ])('reports one stable code for fixture %s', (nct, expected) => {
    expect(studyCodes(nct)).toEqual(expected);
  });

  it('reports several codes for one record', () => {
    expect(studyCodes('NCT99990009')).toEqual([
      'STUDY_PHASE_UNKNOWN_VALUE',
      'STUDY_STATUS_UNKNOWN_VALUE',
    ]);
  });

  it('accepts NA and UNKNOWN phases, UNKNOWN status and expanded-access statuses', () => {
    const base = mapClinicalTrialsStudy(studies[0]);
    expect(validateStudy({ ...base, phase: 'NA' }).ok).toBe(true);
    expect(validateStudy({ ...base, phase: 'UNKNOWN', status: 'UNKNOWN' }).ok).toBe(true);
    expect(
      validateStudy({ ...base, status: 'AVAILABLE', startDate: null, completionDate: null }).ok,
    ).toBe(true);
  });
});

describe('error code list', () => {
  it('has unique codes, and every publication/study code is exercised by a fixture above', () => {
    expect(new Set(ALL_ERROR_CODES).size).toBe(ALL_ERROR_CODES.length);
    const seen = new Set<string>();
    for (const raw of publications) {
      const r = validatePublication(mapEuropePmcRecord(raw), NOW);
      if (!r.ok) r.issues.forEach((i) => seen.add(i.code));
    }
    for (const raw of studies) {
      const r = validateStudy(mapClinicalTrialsStudy(raw));
      if (!r.ok) r.issues.forEach((i) => seen.add(i.code));
    }
    expect([...seen].sort()).toEqual(
      [...PUBLICATION_ERROR_CODES, ...STUDY_ERROR_CODES, 'SOURCE_RECORD_ID_MISSING'].sort(),
    );
  });
});
