import { describe, expect, it } from 'vitest';
import { parseCliArgs } from './args.js';
import { formatSummary } from './import.js';

describe('parseCliArgs', () => {
  it('defaults to every source and disease with the Sprint 1 caps', () => {
    expect(parseCliArgs([])).toEqual({
      sources: ['europe_pmc', 'clinicaltrials_gov'],
      disease: null,
      maxTotal: 5000,
      perDisease: { europe_pmc: 500, clinicaltrials_gov: 300 },
      fixture: null,
    });
  });

  it('reads the options', () => {
    const options = parseCliArgs([
      '--source',
      'clinicaltrials_gov',
      '--disease',
      'fabry-disease',
      '--max-total',
      '100',
      '--pubs-per-disease',
      '10',
      '--studies-per-disease',
      '20',
    ]);
    expect(options).toMatchObject({
      sources: ['clinicaltrials_gov'],
      disease: 'fabry-disease',
      maxTotal: 100,
      perDisease: { europe_pmc: 10, clinicaltrials_gov: 20 },
    });
  });

  it.each([
    [['--source', 'pubmed']],
    [['--disease', 'asthma']],
    [['--max-total', '0']],
    [['--max-total', '5001']],
    [['--max-total', 'many']],
    [['--fixture', 'x.json']],
    [['--unknown']],
  ])('rejects %j', (argv) => {
    expect(() => parseCliArgs(argv)).toThrow();
  });
});

describe('formatSummary', () => {
  it('prints one row per run, skipped steps and the totals', () => {
    const text = formatSummary({
      totalFetched: 12,
      runs: [
        {
          runId: 'r',
          source: 'europe_pmc',
          diseaseSlug: 'fabry-disease',
          query: '',
          fetched: 12,
          valid: 10,
          invalid: 2,
          created: 10,
          updated: 0,
          unchanged: 0,
          status: 'partial',
          errorSummary: null,
        },
      ],
      skipped: [{ source: 'clinicaltrials_gov', diseaseSlug: 'fabry-disease' }],
    });
    expect(text).toContain('europe_pmc');
    expect(text).toContain('partial');
    expect(text).toContain('skipped (cap reached)');
    expect(text).toMatch(/TOTAL\s+12\s+10\s+2/);
  });
});
