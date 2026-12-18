const rawApiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';
const API_BASE = rawApiBase.endsWith('/api/v1') ? rawApiBase.slice(0, -'/api/v1'.length) : rawApiBase;

let accessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let onUnauthorized: (() => void) | null = null;

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler;
}

async function parseErrorMessage(res: Response): Promise<{ message: string; code?: string }> {
  try {
    const data = (await res.json()) as {
      detail?: string | { message?: string; msg?: string }[];
      message?: string;
      code?: string;
      error?: { message?: string; code?: string };
    };
    if (data.error?.message) return { message: data.error.message, code: data.error.code };
    if (typeof data.message === 'string') return { message: data.message, code: data.code };
    if (typeof data.detail === 'string') return { message: data.detail, code: data.code };
    if (Array.isArray(data.detail) && data.detail.length > 0) {
      const first = data.detail[0];
      return { message: first?.message || first?.msg || `Request failed (${res.status})` };
    }
  } catch {
    // ignore JSON parse failure
  }
  return { message: res.statusText || `Request failed (${res.status})` };
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/admin/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        accessToken = null;
        return null;
      }
      const data = (await res.json()) as { access_token: string };
      accessToken = data.access_token;
      return accessToken;
    } catch {
      accessToken = null;
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean; retryOn401?: boolean } = {},
): Promise<T> {
  const { skipAuth = false, retryOn401 = true, headers, ...rest } = options;
  const reqHeaders = new Headers(headers);
  if (!reqHeaders.has('Content-Type') && rest.body && !(rest.body instanceof FormData)) {
    reqHeaders.set('Content-Type', 'application/json');
  }
  if (!skipAuth && accessToken) {
    reqHeaders.set('Authorization', `Bearer ${accessToken}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: reqHeaders,
    credentials: 'include',
  });

  if (res.status === 401 && !skipAuth && retryOn401) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      return apiRequest<T>(path, { ...options, retryOn401: false });
    }
    onUnauthorized?.();
  }

  if (!res.ok) {
    const { message, code } = await parseErrorMessage(res);
    throw new ApiError(message, res.status, code);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const http = {
  get: <T>(path: string) => apiRequest<T>(path, { method: 'GET' }),
  post: <T>(path: string, body?: unknown, skipAuth = false) =>
    apiRequest<T>(path, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      skipAuth,
    }),
  put: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, {
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  patch: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, {
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  upload: <T>(path: string, formData: FormData) =>
    apiRequest<T>(path, {
      method: 'POST',
      body: formData,
    }),
  del: <T>(path: string) => apiRequest<T>(path, { method: 'DELETE' }),
};
