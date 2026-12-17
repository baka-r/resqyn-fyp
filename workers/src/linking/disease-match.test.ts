import { describe, expect, it } from 'vitest';
import { mapClinicalTrialsStudy } from '../connectors/clinicaltrials.js';
import { mapEuropePmcRecord } from '../connectors/europe-pmc.js';
import { FABRY } from '../testing/helpers.js';
import { decidePublicationLink, decideStudyLink } from './disease-match.js';

const publication = (title: string) =>
  mapEuropePmcRecord({ id: '1', source: 'MED', pmid: '1', title });
const study = (title: string, conditions: string[]) =>
  mapClinicalTrialsStudy({
    protocolSection: {
      identificationModule: { nctId: 'NCT00000001', briefTitle: title },
      conditionsModule: { conditions },
    },
  });

describe('decidePublicationLink', () => {
  it('approves when the disease name is in the title', () => {
    expect(
      decidePublicationLink(FABRY, publication('Cardiac outcomes in Fabry disease: a cohort')),
    ).toEqual({
      reviewStatus: 'approved',
      mappingBasis: 'Exact name or reviewed synonym "Fabry disease" found in title',
    });
  });

  it('approves on a reviewed synonym, ignoring case, hyphens and apostrophe style', () => {
    expect(
      decidePublicationLink(FABRY, publication('ANDERSON FABRY DISEASE and the heart'))
        .mappingBasis,
    ).toBe('Exact name or reviewed synonym "Anderson-Fabry disease" found in title');
    expect(
      decidePublicationLink(FABRY, publication('Fabry’s disease in children')).reviewStatus,
    ).toBe('approved');
  });

  it('needs review when only the search matched (title without the disease)', () => {
    expect(
      decidePublicationLink(
        FABRY,
        publication('Transcatheter edge-to-edge repair of the tricuspid valve'),
      ),
    ).toEqual({
      reviewStatus: 'needs_review',
      mappingBasis: 'Matched by search query only (not in title); needs review',
    });
  });

  it('does not match part of a longer word', () => {
    expect(
      decidePublicationLink(FABRY, publication('Nonfabry diseases of the kidney')).reviewStatus,
    ).toBe('needs_review');
  });
});

describe('decideStudyLink', () => {
  it('approves from the title', () => {
    expect(decideStudyLink(FABRY, study('Gene therapy for Fabry Disease', [])).reviewStatus).toBe(
      'approved',
    );
  });

  it('approves from any condition and says which one', () => {
    expect(
      decideStudyLink(FABRY, study('Enzyme study', ['Kidney failure', "Fabry's Disease"])),
    ).toEqual({
      reviewStatus: 'approved',
      mappingBasis:
        'Exact name or reviewed synonym "Fabry\'s disease" found in condition "Fabry\'s Disease"',
    });
  });

  it('needs review when neither title nor conditions contain the disease', () => {
    expect(
      decideStudyLink(FABRY, study('Lysosomal storage study', ['Lysosomal Storage Diseases'])),
    ).toEqual({
      reviewStatus: 'needs_review',
      mappingBasis: 'Matched by search query only (not in title or conditions); needs review',
    });
  });
});
