import { redirect } from 'next/navigation';
import { api, ApiError, query } from './api';

export type SearchParams = Record<string, string | string[] | undefined>;

/** The first value of a query parameter ("" counts as absent). */
export function single(params: SearchParams, name: string): string | undefined {
  const value = params[name];
  return (Array.isArray(value) ? value.join(',') : value) || undefined;
}

export type Loaded<T> =
  | { state: 'ok'; data: T }
  /** The filters or the page number were refused. */
  | { state: 'invalid' }
  | { state: 'not_in_pilot' };

/**
 * Loads a filtered list. A refused filter and a topic outside the pilot are answers to show; a
 * newer dataset version sends the visitor to its first page; any other failure reaches error.tsx.
 */
export async function loadList<T>(
  apiPath: string,
  apiParams: Record<string, string | number | undefined>,
  latestHref: () => string,
): Promise<Loaded<T>> {
  try {
    return { state: 'ok', data: await api<T>(`${apiPath}${query(apiParams)}`) };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 400) return { state: 'invalid' };
      if (error.status === 404 && error.code === 'not_in_pilot') return { state: 'not_in_pilot' };
      if (error.code === 'dataset_version_superseded') redirect(latestHref());
    }
    throw error;
  }
}

/** A single record, or null when the current dataset does not offer it in this context. */
export async function loadRecord<T>(
  apiPath: string,
  apiParams: Record<string, string | undefined>,
  latestHref: () => string,
): Promise<T | null> {
  try {
    return await api<T>(`${apiPath}${query(apiParams)}`);
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 400 || error.status === 404) return null;
      if (error.code === 'dataset_version_superseded') redirect(latestHref());
    }
    throw error;
  }
}
