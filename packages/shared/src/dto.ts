import type { DatePrecision, DataSourceCode, Role, TextLevel } from './constants';

/**
 * Response shapes of the read API. The API produces them, the web app consumes them.
 * Dates are ISO strings (date-only values are yyyy-mm-dd).
 */

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** The published dataset version a researcher view was read from. */
export interface DatasetVersionRef {
  label: string;
  publishedAt: string;
}

/** A page of published evidence; datasetVersion is null while nothing has been published. */
export interface EvidencePage<T> extends Page<T> {
  datasetVersion: DatasetVersionRef | null;
}

export interface CodeLabel {
  code: string;
  label: string;
}

export interface CodeLabelCount extends CodeLabel {
  count: number;
}

export interface YearCount {
  year: number;
  count: number;
}

export interface CurrentUser {
  id: string;
  email: string;
  displayName: string | null;
  roles: Role[];
}

export interface DiseaseSummary {
  id: string;
  slug: string;
  name: string;
  inPilot: boolean;
  /** Reviewed synonyms, shortest first. */
  synonyms: string[];
  /** Published records linked to the disease through an approved link. */
  publicationCount: number;
  studyCount: number;
  /** Latest retrieval time among the disease's records. */
  retrievedAt: string | null;
  /** The name or synonym the search matched; null without a search. */
  matchedTerm: string | null;
}

export interface DiseaseProfile extends DiseaseSummary {
  description: string | null;
  sources: string[];
  datasetVersion: string | null;
  datasetPublishedAt: string | null;
  latestPublicationYear: number | null;
  publicationsByYear: YearCount[];
  studiesByYear: YearCount[];
  recentPublications: PublicationSummary[];
  recentStudies: StudySummary[];
  identifiers: { type: string; value: string }[];
  coverage: {
    textLevels: CodeLabelCount[];
    sources: { code: DataSourceCode; name: string; publications: number; studies: number }[];
    studyStatuses: CodeLabelCount[];
    studyPhases: CodeLabelCount[];
  };
}

export interface PublicationIdentifier {
  type: 'pmid' | 'pmcid' | 'doi' | 'europe_pmc_id';
  label: string;
  value: string;
  url: string | null;
}

export interface PublicationSummary {
  id: string;
  title: string;
  year: number | null;
  /** The identifier shown in lists: PMID, else PMCID, else DOI. */
  identifier: PublicationIdentifier | null;
  source: string;
  sourceCode: DataSourceCode;
  textLevel: TextLevel;
  sourceUrl: string | null;
}

export interface PublicationDetail extends PublicationSummary {
  authors: string[];
  journal: string | null;
  publishedOn: string | null;
  datePrecision: DatePrecision | null;
  retrievedAt: string | null;
  identifiers: PublicationIdentifier[];
  /** Identifier types the source did not supply for this record. */
  missingIdentifiers: string[];
  sourceRecordId: string;
  datasetVersion: DatasetVersionRef;
  /** Only present where the source supplied an abstract. */
  abstract: string | null;
  diseases: { slug: string; name: string }[];
  saved: boolean;
}

export interface StudySummary {
  id: string;
  nctId: string;
  title: string;
  phase: CodeLabel;
  status: CodeLabel;
  type: CodeLabel;
  startOn: string | null;
  startPrecision: DatePrecision | null;
  source: string;
  sourceUrl: string | null;
}

export interface StudyDetail extends StudySummary {
  sourceRecordId: string;
  datasetVersion: DatasetVersionRef;
  completionOn: string | null;
  completionPrecision: DatePrecision | null;
  /** "Last update posted" date reported by the source. */
  lastUpdatedOn: string | null;
  retrievedAt: string | null;
  conditions: string[];
  diseases: { slug: string; name: string }[];
  saved: boolean;
}

export interface DashboardSummary {
  publications: number;
  studies: number;
  latestPublicationYear: number | null;
  datasetVersion: string | null;
  datasetPublishedAt: string | null;
  publicationsByYear: YearCount[];
  studyStatuses: CodeLabelCount[];
  /** Records per year for the sparklines on the stat cards. */
  publicationTrend: number[];
  studyTrend: number[];
}

export interface ImportRunSummary {
  id: string;
  /** Short display code, e.g. IMP-1A2B3C4D. */
  code: string;
  source: string;
  sourceCode: DataSourceCode;
  disease: string | null;
  query: string;
  startedAt: string;
  finishedAt: string | null;
  status: 'running' | 'succeeded' | 'partial' | 'failed';
  fetched: number;
  valid: number;
  invalid: number;
  errorSummary: string | null;
  /** What happened to the valid records; null for runs made before this was recorded. */
  created: number | null;
  updated: number | null;
  /** Records already held and unchanged: repeats that added nothing (PB-16). */
  unchanged: number | null;
  windowStart: string | null;
  windowEnd: string | null;
  /** Latest revision date the source reported for a record of this run. */
  sourceUpdatedOn: string | null;
}

export interface ImportRunError {
  id: string;
  errorCode: string;
  recordRef: string | null;
  message: string;
}

export interface LinkReviewItem {
  id: string;
  kind: 'publication' | 'study';
  disease: { slug: string; name: string };
  recordId: string;
  recordTitle: string;
  /** Identifier line, e.g. "PMID 123" or "NCT01234567". */
  recordSubtitle: string;
  mappingBasis: string;
  status: 'proposed' | 'needs_review' | 'approved' | 'rejected';
  /** The original source page, to check the mapping basis against the record. */
  sourceUrl: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
}

export interface LinkReviewPage extends Page<LinkReviewItem> {
  /** Links still waiting for a decision, whatever list is shown. */
  pending: number;
}

export interface SavedRecord {
  id: string;
  kind: 'publication' | 'study';
  recordId: string;
  title: string;
  subtitle: string;
  savedAt: string;
  notes: { id: string; body: string; updatedAt: string }[];
}

export interface RecordIdentifier {
  type: string;
  label: string;
  value: string;
  url: string | null;
}

/** Where a published record came from (PB-19). Nothing here is ever generated for a missing value. */
export interface SourceIdentity {
  type: 'publication' | 'study';
  recordId: string;
  title: string;
  source: { code: DataSourceCode; name: string };
  sourceRecordId: string;
  identifiers: RecordIdentifier[];
  missingIdentifiers: { type: string; label: string }[];
  sourceUrl: string | null;
  retrievedAt: string;
  sourceUpdatedOn: string | null;
  datasetVersion: DatasetVersionRef;
}

/** Four different states that must never be shown as one another (PB-26). */
export type CoverageOutcome = 'not_in_pilot' | 'dataset_unavailable' | 'no_evidence' | 'available';

export interface SourceCoverage {
  code: DataSourceCode;
  name: string;
  publications: number;
  studies: number;
  retrievedFrom: string | null;
  retrievedTo: string | null;
  sourceUpdatedTo: string | null;
}

export interface MissingFieldCount {
  key: string;
  label: string;
  recordType: 'publication' | 'study';
  /** not_reported: the source gave no value. not_applicable: the field does not apply. */
  kind: 'not_reported' | 'not_applicable' | 'unavailable';
  count: number;
}

export interface DiseaseCoverage {
  outcome: CoverageOutcome;
  disease: { slug: string; name: string } | null;
  datasetVersion: DatasetVersionRef | null;
  totals: { publications: number; studies: number };
  sources: SourceCoverage[];
  missing: MissingFieldCount[];
}

export interface DatasetChange {
  eligible: number;
  added: number;
  changed: number;
  removed: number;
}

/** What publishing now would do, compared with the current version. */
export interface DatasetPreview {
  current: DatasetVersionRef | null;
  publications: DatasetChange;
  studies: DatasetChange;
  links: DatasetChange;
  pendingLinks: number;
  rejectedRecords: number;
  canPublish: boolean;
}

export interface DatasetVersionSummary extends DatasetVersionRef {
  publishedBy: string | null;
  note: string | null;
  publications: number;
  studies: number;
  links: number;
  isCurrent: boolean;
}

/** What Ask Resqyn did with a question (PB-37, PB-41, PB-69). */
export type AskOutcome =
  | 'answered'
  | 'insufficient_evidence'
  | 'refused_medical_advice'
  | 'out_of_scope'
  | 'choose_disease'
  | 'records_only'
  | 'error';

/** One published record shown with a reply. `ref` is the number the claims cite. */
export interface AskRecord {
  ref: number;
  type: 'publication' | 'study';
  id: string;
  title: string;
  /** Short facts under the title: journal and year, or phase, status and start. */
  details: string[];
  identifier: string | null;
  source: string;
  sourceUrl: string | null;
}

export interface AskClaim {
  text: string;
  citations: number[];
}

export interface AskStats {
  publications: number;
  studies: number;
  recruiting: number;
  latestPublicationYear: number | null;
}

export interface AskChart {
  title: string;
  kind: 'bars' | 'years';
  items: CodeLabelCount[];
}

export interface AskReply {
  conversationId: string | null;
  outcome: AskOutcome;
  disease: { slug: string; name: string } | null;
  datasetVersion: DatasetVersionRef | null;
  message: string;
  /** Sentences written from the records; empty for database replies. */
  claims: AskClaim[];
  records: AskRecord[];
  stats: AskStats | null;
  charts: AskChart[];
  links: Array<{ label: string; href: string }>;
  suggestions: string[];
  /** True when the sentences were written by the language model. */
  generated: boolean;
}
