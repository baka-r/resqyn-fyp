import type { LinkReviewItem } from '@resqyn/shared';

export type Decision = 'approved' | 'rejected';

/** Screen-reader announcement after a decision. */
export function decisionMessage(decision: Decision, item: LinkReviewItem): string {
  return `${decision === 'approved' ? 'Approved' : 'Rejected'} link: ${item.disease.name}, ${item.recordTitle}.`;
}

/** Footer line under the table. */
export function showingLabel(shown: number, pending: number): string {
  return `Showing ${shown} of ${pending} pending ${pending === 1 ? 'link' : 'links'}`;
}

/** Puts a row back where it was (after a failed decision), keeping the list order. */
export function restoreItem(
  items: LinkReviewItem[],
  item: LinkReviewItem,
  index: number,
): LinkReviewItem[] {
  if (items.some((existing) => existing.kind === item.kind && existing.id === item.id))
    return items;
  const next = items.slice();
  next.splice(Math.min(index, next.length), 0, item);
  return next;
}
