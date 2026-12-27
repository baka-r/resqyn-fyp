/**
 * Codes stored in the lookup tables of the database (db/migrations/*_seed_lookups.sql).
 * Keep both places in sync: src/lookup-sync.test.ts fails when they drift apart.
 */
export const RECORD_STATUSES = ['draft', 'validated', 'published', 'rejected'] as const;
export type RecordStatus = (typeof RECORD_STATUSES)[number];

export const LINK_REVIEW_STATUSES = ['proposed', 'needs_review', 'approved', 'rejected'] as const;
export type LinkReviewStatus = (typeof LINK_REVIEW_STATUSES)[number];

export const TEXT_LEVELS = ['title_only', 'abstract', 'open_access_full_text'] as const;
export type TextLevel = (typeof TEXT_LEVELS)[number];

export const DATE_PRECISIONS = ['year', 'month', 'day'] as const;
export type DatePrecision = (typeof DATE_PRECISIONS)[number];

export const DATA_SOURCES = ['europe_pmc', 'clinicaltrials_gov'] as const;
export type DataSourceCode = (typeof DATA_SOURCES)[number];

export const ROLES = ['researcher', 'admin'] as const;
export type Role = (typeof ROLES)[number];

/** ClinicalTrials.gov API v2 phase values, plus UNKNOWN for missing values. */
export const STUDY_PHASES = [
  'EARLY_PHASE1',
  'PHASE1',
  'PHASE1_PHASE2',
  'PHASE2',
  'PHASE2_PHASE3',
  'PHASE3',
  'PHASE4',
  'NA',
  'UNKNOWN',
] as const;
export type StudyPhase = (typeof STUDY_PHASES)[number];

/** ClinicalTrials.gov API v2 overall statuses (lookup_study_status). */
export const STUDY_STATUSES = [
  'NOT_YET_RECRUITING',
  'RECRUITING',
  'ENROLLING_BY_INVITATION',
  'ACTIVE_NOT_RECRUITING',
  'COMPLETED',
  'SUSPENDED',
  'TERMINATED',
  'WITHDRAWN',
  'UNKNOWN',
  'AVAILABLE',
  'NO_LONGER_AVAILABLE',
  'APPROVED_FOR_MARKETING',
  'TEMPORARILY_NOT_AVAILABLE',
] as const;
export type StudyStatus = (typeof STUDY_STATUSES)[number];

export const STUDY_TYPES = [
  'INTERVENTIONAL',
  'OBSERVATIONAL',
  'EXPANDED_ACCESS',
  'UNKNOWN',
] as const;
export type StudyType = (typeof STUDY_TYPES)[number];

/** Pilot limit: publications and studies together. */
export const RECORD_CAP = 5000;

/**
 * Postgres advisory lock that keeps publishing apart from record writes: importers and link
 * reviews take it shared, resqyn.publish_dataset() takes it exclusively (see the migration).
 */
export const PUBLISH_LOCK_KEY = 7273001;
