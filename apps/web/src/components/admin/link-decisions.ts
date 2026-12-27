import type { LinkReviewItem } from '@resqyn/shared';

export type Decision = 'approved' | 'rejected';

/** What the reviewer saw; the server refuses the decision if the link has moved on since. */
export function seenState(status: LinkReviewItem['status']): Decision | 'pending' {
  return status === 'approved' || status === 'rejected' ? status : 'pending';
}

/** Announcement after a decision. */
export function decisionMessage(decision: Decision, item: LinkReviewItem): string {
  return `${decision === 'approved' ? 'Approved' : 'Rejected'} link: ${item.disease.name}, ${item.recordTitle}. It changes what researchers see only after the next publish.`;
}

/** Footer line under the table. */
export function showingLabel(shown: number, total: number, kind: 'pending' | 'reviewed'): string {
  return `Showing ${shown} of ${total} ${kind} ${total === 1 ? 'link' : 'links'}`;
}
