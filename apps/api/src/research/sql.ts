import type { PublicationIdentifier, RecordIdentifier } from '@resqyn/shared';

/**
 * Reusable SQL fragments. Researcher reads use only the published_* snapshot tables, which hold
 * validated records with approved disease links of one dataset version (PB-21).
 */
export const APPROVED = `(select id from lookup_link_review_status where code = 'approved')`;

/** Order in which a publication's identifiers are preferred for display. */
export const IDENTIFIER_ORDER = `array['pmid', 'pmcid', 'doi', 'europe_pmc_id']`;

const LABELS: Record<PublicationIdentifier['type'], string> = {
  pmid: 'PMID',
  pmcid: 'PMCID',
  doi: 'DOI',
  europe_pmc_id: 'Europe PMC',
};

export function publicationIdentifier(type: string, value: string): PublicationIdentifier {
  const known = (type in LABELS ? type : 'europe_pmc_id') as PublicationIdentifier['type'];
  const urls: Record<PublicationIdentifier['type'], string | null> = {
    pmid: `https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(value)}/`,
    pmcid: `https://pmc.ncbi.nlm.nih.gov/articles/${encodeURIComponent(value)}/`,
    doi: `https://doi.org/${value.split('/').map(encodeURIComponent).join('/')}`,
    europe_pmc_id: `https://europepmc.org/article/${value.replace(':', '/')}`,
  };
  return { type: known, label: LABELS[known], value, url: urls[known] };
}

export function studyIdentifier(nctId: string): RecordIdentifier {
  return {
    type: 'nct',
    label: 'NCT ID',
    value: nctId,
    url: `https://clinicaltrials.gov/study/${encodeURIComponent(nctId)}`,
  };
}

/** The identifiers a reader expects of a publication that this record does not have. */
export function missingPublicationIdentifiers(
  present: Array<{ type: string }>,
): Array<{ type: string; label: string }> {
  const have = new Set(present.map((identifier) => identifier.type));
  return (['pmid', 'pmcid', 'doi'] as const)
    .filter((type) => !have.has(type))
    .map((type) => ({ type, label: LABELS[type] }));
}

export function pagination(page: number, pageSize: number): { limit: number; offset: number } {
  return { limit: pageSize, offset: (page - 1) * pageSize };
}

/** Collects WHERE conditions and their positional parameters. */
export class Where {
  private readonly conditions: string[] = [];
  readonly params: unknown[] = [];

  add(condition: (placeholder: string) => string, value: unknown): this {
    this.params.push(value);
    this.conditions.push(condition(`$${this.params.length}`));
    return this;
  }

  addRaw(condition: string): this {
    this.conditions.push(condition);
    return this;
  }

  get sql(): string {
    return this.conditions.length > 0 ? `where ${this.conditions.join(' and ')}` : '';
  }
}

/** Escapes LIKE wildcards so user text is matched literally. */
export function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}
