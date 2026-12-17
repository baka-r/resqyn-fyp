import { describe, expect, it } from 'vitest';
import { parseSourceDate } from './dates.js';
import { canonicalJson, cleanText, containsPhrase, normalizePhrase, sha256Hex } from './text.js';

describe('cleanText', () => {
  it('strips tags, decodes entities and collapses whitespace', () => {
    expect(
      cleanText('<h4>Background</h4> Fabry &amp; Gaucher <i>disease</i> (n&#61;5).\n  Done'),
    ).toBe('Background Fabry & Gaucher disease (n=5). Done');
  });

  it('strips markup that arrives entity-encoded, as Europe PMC sometimes delivers it', () => {
    expect(cleanText('Novel &lt;i&gt;GLA&lt;/i&gt; Variants: p &lt; 0.05')).toBe(
      'Novel GLA Variants: p < 0.05',
    );
  });

  it('returns null for empty or missing text', () => {
    expect(cleanText('  <p> </p> ')).toBeNull();
    expect(cleanText(undefined)).toBeNull();
  });
});

describe('canonicalJson and sha256Hex', () => {
  it('ignores key order and undefined values', () => {
    const a = canonicalJson({ b: 1, a: { d: [1, 2], c: undefined } });
    const b = canonicalJson({ a: { c: undefined, d: [1, 2] }, b: 1 });
    expect(a).toBe(b);
    expect(a).toBe('{"a":{"d":[1,2]},"b":1}');
    expect(sha256Hex(a)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('phrase matching', () => {
  it('normalises apostrophes, hyphens, case and accents', () => {
    expect(normalizePhrase('Huntington’s Disease')).toBe('huntingtons disease');
    expect(normalizePhrase('Anderson-Fabry disease')).toBe('anderson fabry disease');
  });

  it('matches whole phrases only', () => {
    expect(containsPhrase('Anderson Fabry disease in men', 'Anderson-Fabry disease')).toBe(true);
    expect(containsPhrase("Huntington's disease models", 'Huntington’s disease')).toBe(true);
    expect(containsPhrase('Nonfabry diseases', 'Fabry disease')).toBe(false);
    expect(containsPhrase('Fabry diseased mice', 'Fabry disease')).toBe(false);
  });
});

describe('parseSourceDate', () => {
  it.each([
    ['2024', '2024-01-01', 'year'],
    ['2024-03', '2024-03-01', 'month'],
    ['2024-03-15', '2024-03-15', 'day'],
  ])('reads %s with its precision', (raw, value, precision) => {
    expect(parseSourceDate(raw)).toEqual({ raw, value, precision });
  });

  it.each(['2024-13', '2024-02-31', '24-03-01', 'March 2024', ''])('rejects %s', (raw) => {
    expect(parseSourceDate(raw).value).toBeNull();
  });
});
