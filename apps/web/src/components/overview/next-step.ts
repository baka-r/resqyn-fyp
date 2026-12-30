import type { DatasetPreview, SavedRecord } from '@resqyn/shared';

/** What a publish would change, across publications, studies and links. */
export function changesToPublish(preview: DatasetPreview): number {
  if (!preview.canPublish) return 0;
  return [preview.publications, preview.studies, preview.links].reduce(
    (sum, change) => sum + change.added + change.changed + change.removed,
    0,
  );
}

/** The newest saved record that has no private note yet. */
export function withoutNote(records: SavedRecord[]): SavedRecord[] {
  return records
    .filter((record) => record.notes.length === 0)
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export interface NextStep {
  title: string;
  text: string;
  action: string;
  href: string;
}

/** The one thing Overview suggests doing now, most pressing first. */
export function nextStep({
  pendingLinks,
  changes,
  records,
  formatCount,
}: {
  /** Only known for administrators. */
  pendingLinks: number | null;
  changes: number | null;
  records: SavedRecord[];
  formatCount: (value: number) => string;
}): NextStep {
  if (pendingLinks) {
    return {
      title: 'Review uncertain disease links',
      text: `${formatCount(pendingLinks)} ${pendingLinks === 1 ? 'link is' : 'links are'} waiting. They stay hidden from researchers until someone approves them.`,
      action: 'Open link review',
      href: '/admin/link-review',
    };
  }
  if (changes) {
    return {
      title: 'Publish the changes',
      text: `${formatCount(changes)} ${changes === 1 ? 'change is' : 'changes are'} ready. Researchers see them after you publish a new dataset version.`,
      action: 'See changes',
      href: '/admin/datasets',
    };
  }
  const bare = withoutNote(records)[0];
  if (bare) {
    return {
      title: bare.title,
      text: 'You saved this record. It has no private note yet.',
      action: 'Add a note',
      href: `/workspace?record=${encodeURIComponent(`${bare.kind}:${bare.recordId}`)}`,
    };
  }
  return {
    title: 'Explore the pilot topics',
    text: 'Find publications and registered studies, each linked to its original source.',
    action: 'Open Discover',
    href: '/discover',
  };
}
