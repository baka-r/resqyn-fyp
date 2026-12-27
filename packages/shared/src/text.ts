/**
 * Normalises text for comparison: lower case, accents removed, apostrophes dropped
 * (Huntington's = Huntingtons), every other non-alphanumeric character becomes a single space.
 */
export function normalizePhrase(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['\u2018\u2019\u02bc\u00b4`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Disease search (PB-23): every word of the query must start a word of the term, so "huntingt",
 * "anderson fabry" and "cancer breast" match while a fragment from the middle of a word does not.
 * Returns the first term that matches (callers list the disease name first), otherwise null.
 */
export function matchSearchTerm(query: string, terms: readonly string[]): string | null {
  const words = normalizePhrase(query).split(' ').filter(Boolean);
  if (words.length === 0) return null;
  return (
    terms.find((term) => {
      const termWords = normalizePhrase(term).split(' ');
      return words.every((word) => termWords.some((candidate) => candidate.startsWith(word)));
    }) ?? null
  );
}
