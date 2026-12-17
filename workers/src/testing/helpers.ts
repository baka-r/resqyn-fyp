import { readFileSync } from 'node:fs';
import type { DiseaseContext } from '../domain/types.js';
import type { FetchFn } from '../lib/http.js';

export function loadFixture<T = unknown>(name: string): T {
  const url = new URL(`../../test-fixtures/${name}`, import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8')) as T;
}

export function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
    ...init,
  });
}

export interface RecordedRequest {
  url: URL;
  headers: Record<string, string>;
}

/** A fetch that records every request and answers through `handler`; no network. */
export function fakeFetch(handler: (url: URL, call: number) => Response | Promise<Response>): {
  fetch: FetchFn;
  requests: RecordedRequest[];
} {
  const requests: RecordedRequest[] = [];
  const fetchImpl = (async (input: Parameters<FetchFn>[0], init?: Parameters<FetchFn>[1]) => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
    );
    requests.push({ url, headers: { ...(init?.headers as Record<string, string> | undefined) } });
    return handler(url, requests.length);
  }) as FetchFn;
  return { fetch: fetchImpl, requests };
}

export const noSleep = async (): Promise<void> => undefined;

export const FABRY: DiseaseContext = {
  id: 'disease-fabry',
  slug: 'fabry-disease',
  name: 'Fabry disease',
  synonyms: ["Fabry's disease", 'Anderson-Fabry disease', 'Alpha-galactosidase A deficiency'],
};

export const GAUCHER: DiseaseContext = {
  id: 'disease-gaucher',
  slug: 'gaucher-disease',
  name: 'Gaucher disease',
  synonyms: ["Gaucher's disease"],
};
