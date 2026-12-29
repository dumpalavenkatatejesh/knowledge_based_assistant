const BASE = import.meta.env.VITE_API_URL ?? '/api';
const TOKEN_KEY = 'kb_token';

export const token = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (value: string) => localStorage.setItem(TOKEN_KEY, value),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Set by the auth provider so an expired session logs the user out from anywhere. */
let onSessionEnd: (message: string) => void = () => {};
export const setSessionEndHandler = (handler: typeof onSessionEnd) => (onSessionEnd = handler);

export async function api<T>(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal } = {}) {
  const headers: Record<string, string> = {};
  const current = token.get();
  if (current) headers.authorization = `Bearer ${current}`;

  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    body = options.body; // the browser sets the multipart boundary itself
  } else if (options.body !== undefined) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { method: options.method, headers, body, signal: options.signal });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, 'NETWORK', 'Cannot reach the server. Check your connection and try again.');
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const code = data?.error?.code ?? 'UNKNOWN';
    const message = data?.error?.message ?? 'The server is not responding. Please try again shortly.';
    if (res.status === 401 && current && (code === 'TOKEN_EXPIRED' || code === 'INVALID_TOKEN')) {
      onSessionEnd(message);
    }
    throw new ApiError(res.status, code, message);
  }
  return data as T;
}

/** Builds a query string, leaving out empty values. */
export function query(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  return `?${search}`;
}
