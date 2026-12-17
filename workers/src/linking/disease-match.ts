import type {
  DiseaseContext,
  LinkDecision,
  MappedPublication,
  MappedStudy,
} from '../domain/types.js';
import { containsPhrase } from '../lib/text.js';

/** The disease name and reviewed synonyms, name first. */
function phrasesOf(disease: DiseaseContext): string[] {
  return [...new Set([disease.name, ...disease.synonyms])];
}

function firstMatch(text: string | null, phrases: string[]): string | null {
  if (!text) return null;
  // The longest phrase is the most specific one ("Anderson-Fabry disease" contains "Fabry disease").
  const matches = phrases.filter((phrase) => containsPhrase(text, phrase));
  return matches.sort((a, b) => b.length - a.length)[0] ?? null;
}

/**
 * Link of a publication to the run's disease. The disease name or a reviewed synonym as a whole
 * phrase in the TITLE is strong evidence (approved). Anything else matched only because the search
 * also looks in abstracts, MeSH terms, keywords and full text, so a person has to review it.
 */
export function decidePublicationLink(
  disease: DiseaseContext,
  publication: MappedPublication,
): LinkDecision {
  const phrase = firstMatch(publication.title, phrasesOf(disease));
  if (phrase) {
    return {
      reviewStatus: 'approved',
      mappingBasis: `Exact name or reviewed synonym "${phrase}" found in title`,
    };
  }
  return {
    reviewStatus: 'needs_review',
    mappingBasis: 'Matched by search query only (not in title); needs review',
  };
}

/** Link of a study: the phrase in the study title or in any condition counts as approved. */
export function decideStudyLink(disease: DiseaseContext, study: MappedStudy): LinkDecision {
  const phrases = phrasesOf(disease);
  const inTitle = firstMatch(study.title, phrases);
  if (inTitle) {
    return {
      reviewStatus: 'approved',
      mappingBasis: `Exact name or reviewed synonym "${inTitle}" found in title`,
    };
  }
  for (const condition of study.conditions) {
    const inCondition = firstMatch(condition, phrases);
    if (inCondition) {
      return {
        reviewStatus: 'approved',
        mappingBasis: `Exact name or reviewed synonym "${inCondition}" found in condition "${condition}"`,
      };
    }
  }
  return {
    reviewStatus: 'needs_review',
    mappingBasis: 'Matched by search query only (not in title or conditions); needs review',
  };
}
