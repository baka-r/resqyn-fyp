export interface FieldIssue {
  path: string;
  message: string;
}

/** An error response from the API (through the web app's own handlers), shaped for forms. */
export class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly issues: FieldIssue[] = [],
    readonly code?: string,
  ) {
    super(message);
    this.name = 'RequestError';
  }
}

/** Calls a web route handler from a client component. Redirects to sign-in when the session ended. */
export async function request<T = void>(
  url: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const response = await fetch(url, {
    method: options.method ?? 'GET',
    headers: options.body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  if (response.status === 401 && !url.startsWith('/api/auth/')) {
    window.location.href = '/sign-in';
    throw new RequestError(401, 'Your session has ended.');
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as {
      message?: string;
      issues?: FieldIssue[];
      code?: string;
    };
    throw new RequestError(
      response.status,
      payload.message ?? 'Something went wrong. Try again.',
      payload.issues ?? [],
      payload.code,
    );
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

/** Call an API endpoint (not an auth one) through the backend-for-frontend route. */
export function backend<T = void>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  return request<T>(`/api/backend/${path.replace(/^\//, '')}`, options);
}

export function issuesByField(error: unknown): Record<string, string> {
  if (!(error instanceof RequestError)) return {};
  return Object.fromEntries(error.issues.map((issue) => [issue.path, issue.message]));
}
