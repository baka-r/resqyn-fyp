import { describe, expect, it } from 'vitest';
import type { DatasetPreview, SavedRecord } from '@resqyn/shared';
import { changesToPublish, nextStep, withoutNote } from './next-step';

const record = (id: string, savedAt: string, note?: string): SavedRecord => ({
  id,
  kind: 'publication',
  recordId: id,
  title: `Record ${id}`,
  subtitle: 'PMID 1',
  savedAt,
  notes: note ? [{ id: 'n', body: note, updatedAt: savedAt }] : [],
});

const change = { eligible: 10, added: 2, changed: 1, removed: 1 };
const preview: DatasetPreview = {
  current: null,
  publications: change,
  studies: change,
  links: change,
  pendingLinks: 3,
  rejectedRecords: 0,
  canPublish: true,
};
const formatCount = (value: number) => String(value);

describe('changesToPublish', () => {
  it('adds up what would change, and nothing when publishing is not possible', () => {
    expect(changesToPublish(preview)).toBe(12);
    expect(changesToPublish({ ...preview, canPublish: false })).toBe(0);
  });
});

describe('withoutNote', () => {
  it('returns unannotated records, newest first', () => {
    const records = [
      record('a', '2026-01-01'),
      record('b', '2026-03-01', 'x'),
      record('c', '2026-02-01'),
    ];
    expect(withoutNote(records).map((r) => r.id)).toEqual(['c', 'a']);
  });
});

describe('nextStep', () => {
  const records = [record('a', '2026-01-01')];

  it('puts waiting links before publishing and notes', () => {
    expect(nextStep({ pendingLinks: 3, changes: 12, records, formatCount }).href).toBe(
      '/admin/link-review',
    );
    expect(nextStep({ pendingLinks: 0, changes: 12, records, formatCount }).href).toBe(
      '/admin/datasets',
    );
  });

  it('suggests a note to a researcher, and Discover when there is nothing saved', () => {
    expect(nextStep({ pendingLinks: null, changes: null, records, formatCount }).href).toBe(
      '/workspace?record=publication%3Aa',
    );
    expect(nextStep({ pendingLinks: null, changes: null, records: [], formatCount }).href).toBe(
      '/discover',
    );
  });
});
