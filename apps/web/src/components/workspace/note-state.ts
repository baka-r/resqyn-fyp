export type NoteStatus = 'none' | 'saved' | 'unsaved';

/** Status text next to the Save button: compares the editor text with the stored note. */
export function noteStatus(draft: string, stored: string | undefined): NoteStatus {
  const text = draft.trim();
  if (stored === undefined) return text.length > 0 ? 'unsaved' : 'none';
  return text === stored.trim() ? 'saved' : 'unsaved';
}

export const NOTE_STATUS_LABEL: Record<NoteStatus, string> = {
  none: 'No note yet',
  saved: 'Saved',
  unsaved: 'Unsaved note',
};

/** The API refuses empty notes (and the same text again is pointless), so Save needs a change. */
export function canSaveNote(draft: string, stored: string | undefined): boolean {
  return draft.trim().length > 0 && noteStatus(draft, stored) === 'unsaved';
}

export function recordKey(record: { kind: string; recordId: string }): string {
  return `${record.kind}:${record.recordId}`;
}

export function recordHref(record: { kind: 'publication' | 'study'; recordId: string }): string {
  return `/${record.kind === 'publication' ? 'publications' : 'studies'}?selected=${encodeURIComponent(record.recordId)}`;
}

export function savedCountLabel(count: number): string {
  return `${count} saved ${count === 1 ? 'record' : 'records'}`;
}
