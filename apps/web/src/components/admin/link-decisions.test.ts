import { describe, expect, it } from 'vitest';
import type { LinkReviewItem } from '@resqyn/shared';
import { decisionMessage, restoreItem, showingLabel } from './link-decisions';

const item = (id: string, kind: 'publication' | 'study' = 'publication'): LinkReviewItem => ({
  id,
  kind,
  disease: { slug: 'fabry-disease', name: 'Fabry disease' },
  recordId: `r-${id}`,
  recordTitle: `Title ${id}`,
  recordSubtitle: 'PMID 1',
  mappingBasis: 'Title term match',
  status: 'needs_review',
});

describe('decisionMessage', () => {
  it('names the disease and the record', () => {
    expect(decisionMessage('approved', item('1'))).toBe('Approved link: Fabry disease, Title 1.');
    expect(decisionMessage('rejected', item('2'))).toBe('Rejected link: Fabry disease, Title 2.');
  });
});

describe('showingLabel', () => {
  it('pluralises', () => {
    expect(showingLabel(1, 1)).toBe('Showing 1 of 1 pending link');
    expect(showingLabel(200, 350)).toBe('Showing 200 of 350 pending links');
  });
});

describe('restoreItem', () => {
  it('puts the row back at its index', () => {
    const list = [item('a'), item('c')];
    expect(restoreItem(list, item('b'), 1).map((i) => i.id)).toEqual(['a', 'b', 'c']);
    expect(restoreItem(list, item('z'), 9).map((i) => i.id)).toEqual(['a', 'c', 'z']);
  });
  it('does not duplicate a row that is already there', () => {
    const list = [item('a')];
    expect(restoreItem(list, item('a'), 0)).toBe(list);
  });
  it('treats the same id of another kind as a different row', () => {
    expect(restoreItem([item('a')], item('a', 'study'), 1)).toHaveLength(2);
  });
});
