import type { ApiSuccessEnvelope, AuthTokensDto } from '@cleanhome/contracts';
import { customerAppEnv } from '@/config/env';
import { ApiClientError, normalizeHttpError } from './api-error';
import { tokenStorage } from './token-storage';

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  idempotencyKey?: string;
  skipAuth?: boolean;
  timeoutMs?: number;
}

let activeRefreshPromise: Promise<string | null> | null = null;

async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  activeRefreshPromise = (async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    if (!refreshToken) {
      tokenStorage.clear();
      return null;
    }

    try {
      const response = await fetch(`${customerAppEnv.apiGatewayUrl}/auth/refresh`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refreshToken }),
        signal: AbortSignal.timeout(10_000),
      });

      if (!response.ok) {
        tokenStorage.clear();
        return null;
      }

      const payload = (await response.json()) as ApiSuccessEnvelope<AuthTokensDto>;
      tokenStorage.setAccessToken(payload.data.accessToken);
      tokenStorage.setRefreshToken(payload.data.refreshToken);
      tokenStorage.setUser(payload.data.user);
      return payload.data.accessToken;
    } catch {
      tokenStorage.clear();
      return null;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<ApiSuccessEnvelope<T>> {
  const method = options.method ?? 'GET';
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${customerAppEnv.apiGatewayUrl}${normalizedPath}`;

  const execute = async (token: string | null): Promise<Response> => {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
    if (!options.skipAuth && token) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (options.idempotencyKey) {
      headers['Idempotency-Key'] = options.idempotencyKey;
    }

    try {
      return await fetch(url, {
        method,
        headers,
        signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
        ...(options.body !== undefined && method !== 'GET'
          ? { body: JSON.stringify(options.body) }
          : {}),
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'TimeoutError') {
        throw new ApiClientError({
          status: 408,
          code: 'REQUEST_TIMEOUT',
          message: 'Yêu cầu quá thời gian chờ. Vui lòng thử lại.',
        });
      }
      throw new ApiClientError({
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng.',
      });
    }
  };

  let response = await execute(tokenStorage.getAccessToken());

  if (response.status === 401 && !options.skipAuth) {
    const refreshedToken = await refreshAccessTokenSingleFlight();
    if (refreshedToken) {
      response = await execute(refreshedToken);
    }
  }

  const rawText = await response.text();
  let parsed: unknown = {};
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = {};
    }
  }

  if (!response.ok) {
    throw normalizeHttpError(response.status, parsed);
  }

  return parsed as ApiSuccessEnvelope<T>;
}
