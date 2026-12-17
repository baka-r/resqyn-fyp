import { describe, expect, it } from 'vitest';
import { canSaveNote, noteStatus, recordHref, recordKey, savedCountLabel } from './note-state';

describe('noteStatus', () => {
  it('is none for an empty editor without a stored note', () => {
    expect(noteStatus('', undefined)).toBe('none');
    expect(noteStatus('   ', undefined)).toBe('none');
  });
  it('is unsaved when text differs from the stored note', () => {
    expect(noteStatus('draft', undefined)).toBe('unsaved');
    expect(noteStatus('new', 'old')).toBe('unsaved');
    expect(noteStatus('', 'old')).toBe('unsaved');
  });
  it('is saved when the text matches the stored note (ignoring outer whitespace)', () => {
    expect(noteStatus('old ', 'old')).toBe('saved');
  });
});

describe('canSaveNote', () => {
  it('needs non-empty changed text', () => {
    expect(canSaveNote('', 'old')).toBe(false);
    expect(canSaveNote('old', 'old')).toBe(false);
    expect(canSaveNote('new', 'old')).toBe(true);
    expect(canSaveNote('first', undefined)).toBe(true);
  });
});

describe('record helpers', () => {
  it('builds keys and links', () => {
    expect(recordKey({ kind: 'study', recordId: 'abc' })).toBe('study:abc');
    expect(recordHref({ kind: 'publication', recordId: 'a b' })).toBe(
      '/publications?selected=a%20b',
    );
    expect(recordHref({ kind: 'study', recordId: 'x' })).toBe('/studies?selected=x');
  });
  it('pluralises the count line', () => {
    expect(savedCountLabel(0)).toBe('0 saved records');
    expect(savedCountLabel(1)).toBe('1 saved record');
    expect(savedCountLabel(2)).toBe('2 saved records');
  });
});
