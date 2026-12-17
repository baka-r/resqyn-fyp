import { z } from 'zod';
import { STUDY_PHASES } from '@resqyn/shared';
import type { MappedPublication, MappedStudy, ValidationIssue } from '../domain/types.js';
import type { MappedDate } from '../lib/dates.js';
import { toIsoDate } from '../lib/dates.js';
import type { ValidationErrorCode } from './codes.js';

export const PMID_PATTERN = /^\d{1,8}$/;
export const PMCID_PATTERN = /^PMC\d+$/;
export const DOI_PATTERN = /^10\.\d{4,9}\/\S+$/;
export const NCT_PATTERN = /^NCT\d{8}$/;

export const STUDY_TYPES = [
  'INTERVENTIONAL',
  'OBSERVATIONAL',
  'EXPANDED_ACCESS',
  'UNKNOWN',
] as const;

/**
 * Status values of the ClinicalTrials.gov API v2 that the importer accepts. The first nine are in
 * lookup_study_status; the last three are expanded-access statuses reported by the live API that the
 * lookup table does not have yet. They are valid source values, so records are not rejected for them;
 * the store falls back to UNKNOWN for a code the database does not know (see persistence).
 */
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

interface IssueParams {
  errorCode: ValidationErrorCode;
  field: string;
}

function add(
  ctx: z.RefinementCtx,
  code: ValidationErrorCode,
  field: string,
  message: string,
): void {
  const params: IssueParams = { errorCode: code, field };
  ctx.addIssue({ code: 'custom', message, params });
}

const mappedDateSchema = z
  .object({
    raw: z.string(),
    value: z.string().nullable(),
    precision: z.enum(['year', 'month', 'day']).nullable(),
  })
  .nullable();

const publicationSchema = (today: string) =>
  z
    .object({
      kind: z.literal('publication'),
      sourceRecordId: z.string().nullable(),
      sourceUrl: z.string().nullable(),
      sourceUpdatedOn: z.string().nullable(),
      identifiers: z.object({
        pmid: z.string().nullable(),
        pmcid: z.string().nullable(),
        doi: z.string().nullable(),
        europePmcId: z.string().nullable(),
      }),
      title: z.string().nullable(),
      authors: z.array(z.string()),
      journal: z.object({ title: z.string(), issn: z.string().nullable() }).nullable(),
      publicationDate: mappedDateSchema,
      abstract: z.string().nullable(),
      textLevel: z.enum(['title_only', 'abstract', 'open_access_full_text']),
    })
    .superRefine((record, ctx) => {
      if (!record.sourceRecordId || record.sourceRecordId.trim() === '') {
        add(
          ctx,
          'SOURCE_RECORD_ID_MISSING',
          'sourceRecordId',
          'The source did not give a record id',
        );
      }
      if (!record.title || record.title.trim() === '') {
        add(ctx, 'PUB_TITLE_MISSING', 'title', 'The record has no title');
      }
      const { pmid, pmcid, doi } = record.identifiers;
      if (pmid !== null && !PMID_PATTERN.test(pmid)) {
        add(ctx, 'PUB_PMID_INVALID', 'identifiers.pmid', `PMID "${pmid}" is not 1-8 digits`);
      }
      if (pmcid !== null && !PMCID_PATTERN.test(pmcid)) {
        add(
          ctx,
          'PUB_PMCID_INVALID',
          'identifiers.pmcid',
          `PMCID "${pmcid}" is not PMC followed by digits`,
        );
      }
      if (doi !== null && !DOI_PATTERN.test(doi)) {
        add(
          ctx,
          'PUB_DOI_INVALID',
          'identifiers.doi',
          `DOI "${doi}" does not match 10.NNNN/suffix`,
        );
      }
      if (pmid === null && pmcid === null && doi === null) {
        add(ctx, 'PUB_NO_IDENTIFIER', 'identifiers', 'The record has no PMID, PMCID or DOI');
      }
      const date = record.publicationDate;
      if (date !== null) {
        if (date.value === null) {
          add(ctx, 'PUB_DATE_INVALID', 'publicationDate', `"${date.raw}" is not a valid date`);
        } else if (date.value > today) {
          add(ctx, 'PUB_DATE_IN_FUTURE', 'publicationDate', `${date.value} is in the future`);
        }
      }
    });

const studySchema = z
  .object({
    kind: z.literal('study'),
    sourceRecordId: z.string().nullable(),
    sourceUrl: z.string().nullable(),
    sourceUpdatedOn: z.string().nullable(),
    nctId: z.string().nullable(),
    title: z.string().nullable(),
    studyType: z.string(),
    phase: z.string(),
    status: z.string(),
    startDate: mappedDateSchema,
    completionDate: mappedDateSchema,
    conditions: z.array(z.string()),
  })
  .superRefine((record, ctx) => {
    if (!record.sourceRecordId || record.sourceRecordId.trim() === '') {
      add(ctx, 'SOURCE_RECORD_ID_MISSING', 'sourceRecordId', 'The source did not give a record id');
    }
    if (record.nctId === null || !NCT_PATTERN.test(record.nctId)) {
      add(
        ctx,
        'STUDY_NCT_INVALID',
        'nctId',
        `NCT id "${record.nctId ?? ''}" is not NCT followed by 8 digits`,
      );
    }
    if (!record.title || record.title.trim() === '') {
      add(ctx, 'STUDY_TITLE_MISSING', 'title', 'The study has no title');
    }
    if (!(STUDY_PHASES as readonly string[]).includes(record.phase)) {
      add(
        ctx,
        'STUDY_PHASE_UNKNOWN_VALUE',
        'phase',
        `Phase "${record.phase}" is not a known value`,
      );
    }
    if (!(STUDY_STATUSES as readonly string[]).includes(record.status)) {
      add(
        ctx,
        'STUDY_STATUS_UNKNOWN_VALUE',
        'status',
        `Status "${record.status}" is not a known value`,
      );
    }
    if (!(STUDY_TYPES as readonly string[]).includes(record.studyType)) {
      add(
        ctx,
        'STUDY_TYPE_UNKNOWN_VALUE',
        'studyType',
        `Study type "${record.studyType}" is not a known value`,
      );
    }
    const start: MappedDate | null = record.startDate;
    const completion: MappedDate | null = record.completionDate;
    if (start !== null && start.value === null) {
      add(ctx, 'STUDY_DATE_INVALID', 'startDate', `Start date "${start.raw}" is not a valid date`);
    }
    if (completion !== null && completion.value === null) {
      add(
        ctx,
        'STUDY_DATE_INVALID',
        'completionDate',
        `Completion date "${completion.raw}" is not a valid date`,
      );
    }
    if (start?.value && completion?.value && completion.value < start.value) {
      add(
        ctx,
        'STUDY_COMPLETION_BEFORE_START',
        'completionDate',
        `Completion ${completion.value} is before start ${start.value}`,
      );
    }
  });

function toIssues(error: z.ZodError): ValidationIssue[] {
  return error.issues.map((issue) => {
    const params = (issue as { params?: Partial<IssueParams> }).params;
    if (!params?.errorCode) {
      // The mappers always produce the right shape, so this is a programming error, not bad data.
      throw new Error(
        `Mapped record has an invalid shape at ${issue.path.join('.')}: ${issue.message}`,
      );
    }
    return {
      code: params.errorCode,
      field: params.field ?? issue.path.join('.'),
      message: issue.message,
    };
  });
}

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; issues: ValidationIssue[] };

/** Checks a mapped publication. `now` fixes "today" for the future-date rule. */
export function validatePublication(
  record: MappedPublication,
  now: Date = new Date(),
): ValidationResult<MappedPublication> {
  const result = publicationSchema(toIsoDate(now)).safeParse(record);
  return result.success
    ? { ok: true, value: record }
    : { ok: false, issues: toIssues(result.error) };
}

export function validateStudy(record: MappedStudy): ValidationResult<MappedStudy> {
  const result = studySchema.safeParse(record);
  return result.success
    ? { ok: true, value: record }
    : { ok: false, issues: toIssues(result.error) };
}
