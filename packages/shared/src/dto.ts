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
}

export interface PublicationDetail extends PublicationSummary {
  authors: string[];
  journal: string | null;
  publishedOn: string | null;
  datePrecision: DatePrecision | null;
  retrievedAt: string | null;
  identifiers: PublicationIdentifier[];
  sourceUrl: string | null;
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
}

export interface StudyDetail extends StudySummary {
  source: string;
  completionOn: string | null;
  completionPrecision: DatePrecision | null;
  /** "Last update posted" date reported by the source. */
  lastUpdatedOn: string | null;
  retrievedAt: string | null;
  sourceUrl: string | null;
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
