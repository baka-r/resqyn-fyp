export type FetchFn = typeof fetch;
export type SleepFn = (ms: number) => Promise<void>;

export const defaultSleep: SleepFn = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
    readonly url: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export interface HttpClientOptions {
  fetch?: FetchFn;
  sleep?: SleepFn;
  now?: () => number;
  /** Generic client identification; never put personal details here. */
  userAgent: string;
  /** Minimum time between the start of two requests (polite throttle). */
  minIntervalMs: number;
  timeoutMs: number;
  /** Retries after the first attempt (so 4 means at most 5 attempts). */
  maxRetries: number;
  backoffBaseMs?: number;
  backoffMaxMs?: number;
  /** Upper bound for a server-requested Retry-After wait. */
  retryAfterMaxMs?: number;
  onRetry?: (info: { url: string; attempt: number; waitMs: number; reason: string }) => void;
}

export interface HttpClient {
  getJson(url: string): Promise<unknown>;
}

/** Retry-After is either a number of seconds or an HTTP date. Returns milliseconds or null. */
export function parseRetryAfter(value: string | null, nowMs: number): number | null {
  if (value === null) return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed) * 1000;
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return null;
  return Math.max(0, date - nowMs);
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

/**
 * Small JSON-over-HTTP client with a request throttle, a timeout, and retries with exponential
 * backoff on 429, 5xx, timeouts and network errors. A Retry-After header wins over the backoff.
 */
export function createHttpClient(options: HttpClientOptions): HttpClient {
  const doFetch = options.fetch ?? fetch;
  const sleep = options.sleep ?? defaultSleep;
  const now = options.now ?? Date.now;
  const backoffBase = options.backoffBaseMs ?? 1000;
  const backoffMax = options.backoffMaxMs ?? 60_000;
  const retryAfterMax = options.retryAfterMaxMs ?? 120_000;
  let lastRequestStartedAt: number | null = null;

  async function throttle(): Promise<void> {
    if (lastRequestStartedAt !== null) {
      const wait = lastRequestStartedAt + options.minIntervalMs - now();
      if (wait > 0) await sleep(wait);
    }
    lastRequestStartedAt = now();
  }

  async function attemptOnce(
    url: string,
  ): Promise<{ json: unknown } | { retryAfterMs: number | null; error: HttpError }> {
    await throttle();
    let response: Response;
    try {
      response = await doFetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': options.userAgent },
        signal: AbortSignal.timeout(options.timeoutMs),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      const timedOut =
        error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
      return {
        retryAfterMs: null,
        error: new HttpError(
          timedOut ? `Request timed out after ${options.timeoutMs} ms` : `Network error: ${reason}`,
          null,
          url,
        ),
      };
    }
    if (response.ok) {
      try {
        return { json: await response.json() };
      } catch (error) {
        // A truncated or non-JSON body is treated like a transient failure.
        const reason = error instanceof Error ? error.message : String(error);
        return {
          retryAfterMs: null,
          error: new HttpError(`Response was not valid JSON: ${reason}`, response.status, url),
        };
      }
    }
    const error = new HttpError(
      `HTTP ${response.status} from ${new URL(url).host}`,
      response.status,
      url,
    );
    if (!isRetryableStatus(response.status)) throw error;
    return { retryAfterMs: parseRetryAfter(response.headers.get('retry-after'), now()), error };
  }

  return {
    async getJson(url: string): Promise<unknown> {
      let lastError: HttpError | null = null;
      for (let attempt = 0; attempt <= options.maxRetries; attempt += 1) {
        const outcome = await attemptOnce(url);
        if ('json' in outcome) return outcome.json;
        lastError = outcome.error;
        if (attempt === options.maxRetries) break;
        const backoff = Math.min(backoffMax, backoffBase * 2 ** attempt);
        const requested =
          outcome.retryAfterMs === null ? 0 : Math.min(retryAfterMax, outcome.retryAfterMs);
        const waitMs = Math.max(backoff, requested);
        options.onRetry?.({ url, attempt: attempt + 1, waitMs, reason: outcome.error.message });
        await sleep(waitMs);
      }
      throw new HttpError(
        `${lastError?.message ?? 'Request failed'} (gave up after ${options.maxRetries + 1} attempts)`,
        lastError?.status ?? null,
        url,
      );
    },
  };
}
