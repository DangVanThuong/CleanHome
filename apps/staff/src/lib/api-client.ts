import type { ApiErrorEnvelope, ApiSuccessEnvelope, AuthTokensDto } from '@cleanhome/contracts';
import { staffAppEnv } from '@/config/env';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

let inMemoryAccessToken: string | null = null;
let activeRefreshPromise: Promise<AuthTokensDto | null> | null = null;
const SESSION_REFRESH_KEY = 'cleanhome_staff_refresh_token';

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(SESSION_REFRESH_KEY);
}

export function setRefreshToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) {
    window.sessionStorage.setItem(SESSION_REFRESH_KEY, token);
  } else {
    window.sessionStorage.removeItem(SESSION_REFRESH_KEY);
  }
}

export function clearStaffSession(): void {
  inMemoryAccessToken = null;
  if (typeof window !== 'undefined') {
    window.sessionStorage.removeItem(SESSION_REFRESH_KEY);
  }
}

export async function refreshStaffSessionSingleFlight(): Promise<AuthTokensDto | null> {
  if (activeRefreshPromise) return activeRefreshPromise;

  activeRefreshPromise = (async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) {
      clearStaffSession();
      return null;
    }

    try {
      const res = await fetch(`${staffAppEnv.apiGatewayUrl}/auth/refresh`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refreshToken }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        clearStaffSession();
        return null;
      }
      const payload = (await res.json()) as ApiSuccessEnvelope<AuthTokensDto>;
      if (payload.data.user.role !== 'STAFF') {
        clearStaffSession();
        return null;
      }
      setAccessToken(payload.data.accessToken);
      setRefreshToken(payload.data.refreshToken);
      return payload.data;
    } catch {
      clearStaffSession();
      return null;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
    skipAuth?: boolean;
  } = {},
): Promise<ApiSuccessEnvelope<T>> {
  const method = options.method ?? 'GET';
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${staffAppEnv.apiGatewayUrl}${normalizedPath}`;

  const execute = async (token: string | null): Promise<Response> => {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
    if (!options.skipAuth && token) {
      headers.Authorization = `Bearer ${token}`;
    }

    return fetch(url, {
      method,
      headers,
      signal: AbortSignal.timeout(10_000),
      body:
        options.body !== undefined && method !== 'GET' ? JSON.stringify(options.body) : undefined,
    });
  };

  if (!options.skipAuth && !inMemoryAccessToken && getRefreshToken()) {
    await refreshStaffSessionSingleFlight();
  }

  let res = await execute(inMemoryAccessToken);
  if (res.status === 401 && !options.skipAuth) {
    const refreshed = await refreshStaffSessionSingleFlight();
    if (refreshed) {
      res = await execute(refreshed.accessToken);
    }
  }

  const json = (await res.json().catch(() => null)) as
    ApiSuccessEnvelope<T> | ApiErrorEnvelope | null;

  if (!res.ok) {
    const errObj = json && 'error' in json ? json.error : null;
    throw new ApiClientError(
      res.status,
      errObj?.code ?? `HTTP_${res.status}`,
      errObj?.message ?? `Yêu cầu thất bại (${res.status}).`,
    );
  }

  if (!json || !('data' in json)) {
    throw new ApiClientError(res.status, 'INVALID_RESPONSE', 'Phản hồi từ máy chủ không hợp lệ.');
  }

  return json;
}
