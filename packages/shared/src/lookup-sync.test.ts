import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DATA_SOURCES,
  DATE_PRECISIONS,
  LINK_REVIEW_STATUSES,
  RECORD_STATUSES,
  ROLES,
  STUDY_PHASES,
  TEXT_LEVELS,
} from './constants';

const seed = readFileSync(
  resolve(__dirname, '../../../db/migrations/20261115000002_seed_lookups.sql'),
  'utf8',
);

/** Codes inserted into one table by the seed migration. */
function seededCodes(table: string): string[] {
  const match = new RegExp(`insert into ${table} \\([^)]*\\) values([\\s\\S]*?)on conflict`).exec(
    seed,
  );
  if (!match?.[1]) throw new Error(`Seed for ${table} not found`);
  return [...match[1].matchAll(/\(\s*'([^']+)'/g)].map((m) => m[1] as string);
}

describe('shared constants match the seeded lookup tables', () => {
  const cases: [string, readonly string[]][] = [
    ['lookup_record_status', RECORD_STATUSES],
    ['lookup_link_review_status', LINK_REVIEW_STATUSES],
    ['lookup_text_level', TEXT_LEVELS],
    ['lookup_date_precision', DATE_PRECISIONS],
    ['lookup_study_phase', STUDY_PHASES],
    ['role', ROLES],
    ['data_source', DATA_SOURCES],
  ];

  it.each(cases)('%s', (table, expected) => {
    expect(seededCodes(table).sort()).toEqual([...expected].sort());
  });
});
