import type { StudyPhase, StudyStatus, StudyType } from '@resqyn/shared';

/** Filter labels; they match the lookup tables seeded in the database. */
export const PHASE_LABELS: Record<StudyPhase, string> = {
  EARLY_PHASE1: 'Early phase 1',
  PHASE1: 'Phase 1',
  PHASE1_PHASE2: 'Phase 1/2',
  PHASE2: 'Phase 2',
  PHASE2_PHASE3: 'Phase 2/3',
  PHASE3: 'Phase 3',
  PHASE4: 'Phase 4',
  NA: 'Not applicable',
  UNKNOWN: 'Not reported',
};

export const STATUS_LABELS: Record<StudyStatus, string> = {
  NOT_YET_RECRUITING: 'Not yet recruiting',
  RECRUITING: 'Recruiting',
  ENROLLING_BY_INVITATION: 'Enrolling by invitation',
  ACTIVE_NOT_RECRUITING: 'Active, not recruiting',
  COMPLETED: 'Completed',
  SUSPENDED: 'Suspended',
  TERMINATED: 'Terminated',
  WITHDRAWN: 'Withdrawn',
  UNKNOWN: 'Unknown',
  AVAILABLE: 'Available',
  NO_LONGER_AVAILABLE: 'No longer available',
  APPROVED_FOR_MARKETING: 'Approved for marketing',
  TEMPORARILY_NOT_AVAILABLE: 'Temporarily not available',
};

export const TYPE_LABELS: Record<StudyType, string> = {
  INTERVENTIONAL: 'Interventional',
  OBSERVATIONAL: 'Observational',
  EXPANDED_ACCESS: 'Expanded access',
  UNKNOWN: 'Not reported',
};
