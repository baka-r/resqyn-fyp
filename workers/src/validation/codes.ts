/**
 * Stable validation error codes (PB-15). They are written to import_run_error.error_code and
 * documented in docs/sprints/sprint-1/validation-rules.md. Never rename a code: add a new one.
 */
export const PUBLICATION_ERROR_CODES = [
  'PUB_TITLE_MISSING',
  'PUB_PMID_INVALID',
  'PUB_PMCID_INVALID',
  'PUB_DOI_INVALID',
  'PUB_DATE_INVALID',
  'PUB_DATE_IN_FUTURE',
  'PUB_NO_IDENTIFIER',
] as const;

export const STUDY_ERROR_CODES = [
  'STUDY_NCT_INVALID',
  'STUDY_TITLE_MISSING',
  'STUDY_PHASE_UNKNOWN_VALUE',
  'STUDY_STATUS_UNKNOWN_VALUE',
  'STUDY_TYPE_UNKNOWN_VALUE',
  'STUDY_DATE_INVALID',
  'STUDY_COMPLETION_BEFORE_START',
] as const;

export const COMMON_ERROR_CODES = ['SOURCE_RECORD_ID_MISSING'] as const;

export const ALL_ERROR_CODES = [
  ...COMMON_ERROR_CODES,
  ...PUBLICATION_ERROR_CODES,
  ...STUDY_ERROR_CODES,
] as const;

export type ValidationErrorCode = (typeof ALL_ERROR_CODES)[number];
