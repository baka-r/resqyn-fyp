import type { PublicationIdentifier } from '@resqyn/shared';

/** Reusable SQL fragments. Only published records are ever read by the API (PB-15). */
export const PUBLISHED = `(select id from lookup_record_status where code = 'published')`;
export const APPROVED = `(select id from lookup_link_review_status where code = 'approved')`;

/**
 * What a researcher may see: a record is published (it passed validation) AND at least one of its
 * disease links is approved. A record that matched a disease only by search (a link waiting in
 * "needs review") stays out of every list and count until an administrator approves the link.
 */
export const publicationVisible = (alias = 'p'): string =>
  `${alias}.record_status_id = ${PUBLISHED} and exists (select 1 from disease_publication_link vl
     where vl.publication_id = ${alias}.id and vl.review_status_id = ${APPROVED})`;
export const studyVisible = (alias = 's'): string =>
  `${alias}.record_status_id = ${PUBLISHED} and exists (select 1 from disease_study_link vl
     where vl.study_id = ${alias}.id and vl.review_status_id = ${APPROVED})`;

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
