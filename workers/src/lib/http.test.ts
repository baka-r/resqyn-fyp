import { describe, expect, it, vi } from 'vitest';
import { fakeFetch, jsonResponse } from '../testing/helpers.js';
import { createHttpClient, HttpError, parseRetryAfter } from './http.js';

function client(
  handler: Parameters<typeof fakeFetch>[0],
  overrides: Partial<Parameters<typeof createHttpClient>[0]> = {},
) {
  const sleeps: number[] = [];
  const { fetch, requests } = fakeFetch(handler);
  const http = createHttpClient({
    fetch,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    userAgent: 'TestClient/1.0',
    minIntervalMs: 0,
    timeoutMs: 1000,
    maxRetries: 3,
    backoffBaseMs: 100,
    ...overrides,
  });
  return { http, sleeps, requests };
}

describe('createHttpClient', () => {
  it('sends a generic user agent and returns the parsed body', async () => {
    const { http, requests } = client(() => jsonResponse({ ok: true }));
    await expect(http.getJson('https://example.test/a')).resolves.toEqual({ ok: true });
    expect(requests[0]?.headers['User-Agent']).toBe('TestClient/1.0');
  });

  it('backs off exponentially on 5xx and then succeeds', async () => {
    const { http, sleeps, requests } = client((_url, call) =>
      call < 4 ? new Response('busy', { status: 503 }) : jsonResponse({ done: call }),
    );
    await expect(http.getJson('https://example.test/a')).resolves.toEqual({ done: 4 });
    expect(requests).toHaveLength(4);
    expect(sleeps).toEqual([100, 200, 400]);
  });

  it('honours Retry-After on 429 when it is longer than the backoff', async () => {
    const { http, sleeps } = client((_url, call) =>
      call === 1
        ? new Response('slow down', { status: 429, headers: { 'retry-after': '7' } })
        : jsonResponse({ ok: 1 }),
    );
    await http.getJson('https://example.test/a');
    expect(sleeps).toEqual([7000]);
  });

  it('does not retry other 4xx answers', async () => {
    const { http, requests } = client(() => new Response('bad query', { status: 400 }));
    await expect(http.getJson('https://example.test/a')).rejects.toMatchObject({ status: 400 });
    expect(requests).toHaveLength(1);
  });

  it('gives up after maxRetries and reports the last status', async () => {
    const { http, requests } = client(() => new Response('', { status: 502 }));
    const error = await http.getJson('https://example.test/a').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpError);
    expect((error as HttpError).status).toBe(502);
    expect((error as HttpError).message).toMatch(/gave up after 4 attempts/);
    expect(requests).toHaveLength(4);
  });

  it('retries network errors and timeouts', async () => {
    const { http, requests } = client((_url, call) => {
      if (call === 1) throw new TypeError('fetch failed');
      if (call === 2) throw Object.assign(new Error('timeout'), { name: 'TimeoutError' });
      return jsonResponse({ ok: true });
    });
    await expect(http.getJson('https://example.test/a')).resolves.toEqual({ ok: true });
    expect(requests).toHaveLength(3);
  });

  it('retries a body that is not JSON', async () => {
    const { http } = client((_url, call) =>
      call === 1 ? new Response('<html>', { status: 200 }) : jsonResponse({ ok: true }),
    );
    await expect(http.getJson('https://example.test/a')).resolves.toEqual({ ok: true });
  });

  it('throttles the start of consecutive requests', async () => {
    let clock = 1000;
    const sleeps: number[] = [];
    const { fetch } = fakeFetch(() => jsonResponse({}));
    const http = createHttpClient({
      fetch,
      now: () => clock,
      sleep: async (ms) => {
        sleeps.push(ms);
        clock += ms;
      },
      userAgent: 'T',
      minIntervalMs: 350,
      timeoutMs: 1000,
      maxRetries: 0,
    });
    await http.getJson('https://example.test/1');
    clock += 100; // the first call took 100 ms
    await http.getJson('https://example.test/2');
    expect(sleeps).toEqual([250]);
  });

  it('notifies about retries', async () => {
    const onRetry = vi.fn();
    const { http } = client(
      (_u, call) => (call === 1 ? new Response('', { status: 500 }) : jsonResponse({})),
      { onRetry },
    );
    await http.getJson('https://example.test/a');
    expect(onRetry).toHaveBeenCalledWith(expect.objectContaining({ attempt: 1, waitMs: 100 }));
  });
});

describe('parseRetryAfter', () => {
  it('reads seconds and HTTP dates', () => {
    expect(parseRetryAfter('3', 0)).toBe(3000);
    expect(
      parseRetryAfter('Wed, 21 Oct 2026 07:28:05 GMT', Date.parse('Wed, 21 Oct 2026 07:28:00 GMT')),
    ).toBe(5000);
    expect(parseRetryAfter('soon', 0)).toBeNull();
    expect(parseRetryAfter(null, 0)).toBeNull();
  });
});
