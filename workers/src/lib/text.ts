import { createHash } from 'node:crypto';

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/** Postgres text and jsonb cannot hold NUL characters. */
export function stripNul(text: string): string {
  return text.split(String.fromCharCode(0)).join('');
}

/** Decodes the handful of entities that appear in source abstracts and titles. */
export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      const code = Number.parseInt(body.slice(2), 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match;
    }
    if (body.startsWith('#')) {
      const code = Number.parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match;
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? match;
  });
}

/**
 * Removes basic HTML/XML markup (abstracts from Europe PMC contain tags such as <h4>, <i>, <sup>),
 * decodes common entities and collapses whitespace. Returns null for an empty result.
 */
export function cleanText(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  // Europe PMC sometimes delivers markup entity-encoded (&lt;i&gt;GLA&lt;/i&gt;), so decode first.
  // Inline formatting tags vanish (H<sub>2</sub>O -> H2O); other tags (headings, paragraphs) separate words.
  const withoutTags = decodeEntities(stripNul(input))
    .replace(/<\/?(?:i|b|u|em|strong|sup|sub|italic|bold)(?:\s[^>]*)?>/gi, '')
    .replace(/<\/?[a-z][^>]*>/gi, ' ');
  const text = withoutTags.replace(/\s+/g, ' ').trim();
  // Tags were replaced by spaces; remove the space they leave before punctuation.
  const tidy = text.replace(/\s+([.,;:!?)])/g, '$1').replace(/\(\s+/g, '(');
  return tidy.length > 0 ? tidy : null;
}

/** Trimmed non-empty string, otherwise null. */
export function nonEmpty(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = stripNul(input).trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** JSON with sorted object keys, so equal content always serialises to the same string. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, item]) => item !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`).join(',')}}`;
}

export function sha256Hex(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

/**
 * Normalises text for whole-phrase comparison: lower case, accents removed, apostrophes dropped
 * (Huntington's = Huntingtons), every other non-alphanumeric character (hyphen, comma, ...) becomes a
 * single space.
 */
export function normalizePhrase(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['‘’ʼ´`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** True when the normalised phrase occurs in the normalised text as whole words. */
export function containsPhrase(text: string, phrase: string): boolean {
  const needle = normalizePhrase(phrase);
  if (needle.length === 0) return false;
  return ` ${normalizePhrase(text)} `.includes(` ${needle} `);
}
