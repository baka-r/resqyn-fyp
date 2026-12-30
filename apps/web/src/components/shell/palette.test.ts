import { describe, expect, it } from 'vitest';
import { paletteGroups } from './palette';

const pages = [
  { href: '/overview', label: 'Overview' },
  { href: '/publications', label: 'Publications' },
];
const diseases = [
  { slug: 'fabry-disease', name: 'Fabry disease', synonyms: ['Anderson-Fabry disease'] },
  { slug: 'gaucher-disease', name: 'Gaucher disease', synonyms: [] },
];

const hrefs = (query: string, title: 'Go to' | 'Actions') =>
  paletteGroups(query, { pages, diseases })
    .find((group) => group.title === title)
    ?.items.map((item) => item.href) ?? [];

describe('paletteGroups', () => {
  it('lists the pages before anything is typed', () => {
    expect(hrefs('', 'Go to')).toEqual(['/overview', '/publications']);
    expect(hrefs('   ', 'Actions')).toEqual([]);
  });

  it('finds a disease by synonym and offers its record lists', () => {
    expect(hrefs('anderson', 'Go to')).toEqual([
      '/discover/fabry-disease',
      '/publications?disease=fabry-disease',
      '/studies?disease=fabry-disease',
    ]);
  });

  it('offers the record lists for the best match only', () => {
    expect(hrefs('disease', 'Go to')).toEqual([
      '/discover/fabry-disease',
      '/publications?disease=fabry-disease',
      '/studies?disease=fabry-disease',
      '/discover/gaucher-disease',
    ]);
  });

  it('always offers to search the typed text, safely encoded', () => {
    expect(hrefs('a&b', 'Actions')).toEqual([
      '/publications?q=a%26b',
      '/studies?q=a%26b',
      '/discover?q=a%26b',
      '/workspace',
    ]);
  });
});
