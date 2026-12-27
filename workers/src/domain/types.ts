import type { DataSourceCode, TextLevel } from '@resqyn/shared';
import type { MappedDate } from '../lib/dates.js';

export type RecordKind = 'publication' | 'study';

/** A disease of the pilot with the phrases used to search and to link records to it. */
export interface DiseaseContext {
  id: string;
  slug: string;
  name: string;
  /** Reviewed synonyms only (disease_synonym.reviewed = true). */
  synonyms: string[];
}

/** The date range of an import run. Both ends are ISO dates or null (not applied). */
export interface ImportWindow {
  start: string | null;
  end: string | null;
}

/**
 * A source record after mapping, before validation. Fields are kept as the source reported them
 * (or null when it did not), so validation can say exactly what is wrong.
 */
export interface MappedPublication {
  kind: 'publication';
  sourceRecordId: string | null;
  sourceUrl: string | null;
  /** Provenance only: when the source last revised the record. Not part of the content hash. */
  sourceUpdatedOn: string | null;
  identifiers: {
    pmid: string | null;
    pmcid: string | null;
    doi: string | null;
    europePmcId: string | null;
  };
  title: string | null;
  authors: string[];
  journal: { title: string; issn: string | null } | null;
  publicationDate: MappedDate | null;
  abstract: string | null;
  textLevel: TextLevel;
}

export interface MappedStudy {
  kind: 'study';
  sourceRecordId: string | null;
  sourceUrl: string | null;
  sourceUpdatedOn: string | null;
  nctId: string | null;
  title: string | null;
  /** INTERVENTIONAL | OBSERVATIONAL | EXPANDED_ACCESS, or UNKNOWN when the source did not report it. */
  studyType: string;
  /** A lookup_study_phase code. NA means "not applicable"; UNKNOWN means "not reported". */
  phase: string;
  /** A lookup_study_status code. UNKNOWN is kept as UNKNOWN. */
  status: string;
  startDate: MappedDate | null;
  completionDate: MappedDate | null;
  conditions: string[];
}

export type MappedRecord = MappedPublication | MappedStudy;

export interface ValidationIssue {
  code: string;
  field: string;
  message: string;
}

/** What the importer knows about one source record when it hands it to the store. */
export interface RecordProvenance {
  source: DataSourceCode;
  retrievedAt: Date;
  contentHash: string;
}

export type LinkReviewCode = 'approved' | 'needs_review';

export interface LinkDecision {
  reviewStatus: LinkReviewCode;
  mappingBasis: string;
}

/** 'capped': a new record that was not stored because the pilot record limit is reached. */
export type UpsertOutcome = 'created' | 'updated' | 'unchanged' | 'capped';
