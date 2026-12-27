import { describe, expect, it } from 'vitest';
import type { LinkReviewItem } from '@resqyn/shared';
import { decisionMessage, seenState, showingLabel } from './link-decisions';

const item: LinkReviewItem = {
  id: '1',
  kind: 'publication',
  disease: { slug: 'fabry-disease', name: 'Fabry disease' },
  recordId: 'r-1',
  recordTitle: 'Title 1',
  recordSubtitle: 'PMID 1',
  mappingBasis: 'Title term match',
  status: 'needs_review',
  sourceUrl: null,
  reviewedBy: null,
  reviewedAt: null,
};

describe('seenState', () => {
  it('treats proposed and needs_review as pending', () => {
    expect(seenState('proposed')).toBe('pending');
    expect(seenState('needs_review')).toBe('pending');
    expect(seenState('approved')).toBe('approved');
    expect(seenState('rejected')).toBe('rejected');
  });
});

describe('decisionMessage', () => {
  it('names the disease and record and says when it takes effect', () => {
    expect(decisionMessage('approved', item)).toBe(
      'Approved link: Fabry disease, Title 1. It changes what researchers see only after the next publish.',
    );
    expect(decisionMessage('rejected', item)).toMatch(/^Rejected link/);
  });
});

describe('showingLabel', () => {
  it('pluralises', () => {
    expect(showingLabel(1, 1, 'pending')).toBe('Showing 1 of 1 pending link');
    expect(showingLabel(25, 350, 'reviewed')).toBe('Showing 25 of 350 reviewed links');
  });
});
