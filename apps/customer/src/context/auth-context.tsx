'use client';

import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AuthTokensDto, AuthUserDto } from '@cleanhome/contracts';
import { apiRequest } from '@/lib/api-client';
import { tokenStorage } from '@/lib/token-storage';

export interface AuthContextValue {
  user: AuthUserDto | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthUserDto>;
  register: (email: string, password: string) => Promise<AuthUserDto>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUserDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      const storedRefresh = tokenStorage.getRefreshToken();
      if (!storedRefresh) {
        if (active) setIsLoading(false);
        return;
      }
      try {
        const res = await apiRequest<AuthTokensDto>('/auth/refresh', {
          method: 'POST',
          body: { refreshToken: storedRefresh },
          skipAuth: true,
        });
        if (!active) return;
        tokenStorage.setAccessToken(res.data.accessToken);
        tokenStorage.setRefreshToken(res.data.refreshToken);
        tokenStorage.setUser(res.data.user);
        setUser(res.data.user);
      } catch {
        tokenStorage.clear();
        if (active) setUser(null);
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<AuthUserDto> => {
    const res = await apiRequest<AuthTokensDto>('/auth/login', {
      method: 'POST',
      body: { email, password },
      skipAuth: true,
    });
    tokenStorage.setAccessToken(res.data.accessToken);
    tokenStorage.setRefreshToken(res.data.refreshToken);
    tokenStorage.setUser(res.data.user);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const register = useCallback(async (email: string, password: string): Promise<AuthUserDto> => {
    const res = await apiRequest<{ user: AuthUserDto }>('/auth/register', {
      method: 'POST',
      body: { email, password },
      skipAuth: true,
    });
    return res.data.user;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      if (refreshToken && tokenStorage.getAccessToken()) {
        await apiRequest<{ loggedOut: boolean }>('/auth/logout', {
          method: 'POST',
          body: { refreshToken },
        });
      }
    } catch {
      // Clear local session regardless of server logout errors
    } finally {
      tokenStorage.clear();
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      login,
      register,
      logout,
    }),
    [user, isLoading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
