'use client';

import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AuthTokensDto, AuthUserDto } from '@cleanhome/contracts';
import {
  apiRequest,
  clearAdminSession,
  getAccessToken,
  getRefreshToken,
  refreshAdminSessionSingleFlight,
  setAccessToken,
  setRefreshToken,
} from '@/lib/api-client';

interface AdminAuthContextValue {
  user: AuthUserDto | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUserDto | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      if (!getRefreshToken()) {
        if (active) setLoading(false);
        return;
      }
      const tokens = await refreshAdminSessionSingleFlight();
      if (active) {
        setUser(tokens ? tokens.user : null);
        setLoading(false);
      }
    }
    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<AuthTokensDto>('/auth/login', {
      method: 'POST',
      body: { email, password },
      skipAuth: true,
    });
    if (res.data.user.role !== 'ADMIN') {
      clearAdminSession();
      throw new Error('Tài khoản này không có quyền Quản trị viên (yêu cầu ADMIN).');
    }
    setAccessToken(res.data.accessToken);
    setRefreshToken(res.data.refreshToken);
    setUser(res.data.user);
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken && getAccessToken()) {
        await apiRequest<unknown>('/auth/logout', {
          method: 'POST',
          body: { refreshToken },
        });
      }
    } catch {
      // Ignore logout errors
    } finally {
      clearAdminSession();
      setUser(null);
    }
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user && user.role === 'ADMIN'),
        login,
        logout,
      }}
    >
      {loading ? (
        <div className="ch-admin-loading">Đang khôi phục phiên quản trị...</div>
      ) : (
        children
      )}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider');
  }
  return ctx;
}

export function AdminProtectedRoute({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { isAuthenticated, loading } = useAdminAuth();

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isAuthenticated, loading, router]);

  if (loading) {
    return <div className="ch-admin-loading">Đang xác thực quyền quản trị...</div>;
  }

  if (!isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}
