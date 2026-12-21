'use client';

import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AuthUserDto } from '@cleanhome/contracts';
import {
  clearStaffSession,
  getAccessToken,
  getRefreshToken,
  refreshStaffSessionSingleFlight,
  setAccessToken,
  setRefreshToken,
} from '@/lib/api-client';
import { staffAuthService } from '@/services/auth.service';

interface StaffAuthContextValue {
  user: AuthUserDto | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const StaffAuthContext = createContext<StaffAuthContextValue | null>(null);

export function StaffAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUserDto | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      if (!getRefreshToken()) {
        if (active) setLoading(false);
        return;
      }
      const tokens = await refreshStaffSessionSingleFlight();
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
    const tokens = await staffAuthService.login(email, password);
    if (tokens.user.role !== 'STAFF') {
      clearStaffSession();
      throw new Error('Tài khoản này không có quyền truy cập Cổng Nhân viên (yêu cầu STAFF).');
    }
    setAccessToken(tokens.accessToken);
    setRefreshToken(tokens.refreshToken);
    setUser(tokens.user);
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken && getAccessToken()) {
        await staffAuthService.logout(refreshToken);
      }
    } catch {
      // Ignore logout API errors and clear local session
    } finally {
      clearStaffSession();
      setUser(null);
    }
  }, []);

  return (
    <StaffAuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user && user.role === 'STAFF'),
        login,
        logout,
      }}
    >
      {loading ? (
        <div className="ch-staff-loading">Đang khôi phục phiên làm việc...</div>
      ) : (
        children
      )}
    </StaffAuthContext.Provider>
  );
}

export function useStaffAuth(): StaffAuthContextValue {
  const ctx = useContext(StaffAuthContext);
  if (!ctx) {
    throw new Error('useStaffAuth must be used within StaffAuthProvider');
  }
  return ctx;
}

export function StaffProtectedRoute({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { isAuthenticated, loading } = useStaffAuth();

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isAuthenticated, loading, router]);

  if (loading) {
    return <div className="ch-staff-loading">Đang xác thực phiên làm việc...</div>;
  }

  if (!isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}
