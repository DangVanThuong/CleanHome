import type { AuthUserDto } from '@cleanhome/contracts';

const SESSION_REFRESH_KEY = 'cleanhome_customer_refresh_token';
const SESSION_USER_KEY = 'cleanhome_customer_user';

// Access token is kept strictly in memory to minimize XSS exposure.
let inMemoryAccessToken: string | null = null;

export const tokenStorage = {
  getAccessToken(): string | null {
    return inMemoryAccessToken;
  },

  setAccessToken(token: string | null): void {
    inMemoryAccessToken = token;
  },

  getRefreshToken(): string | null {
    if (typeof window === 'undefined') return null;
    return window.sessionStorage.getItem(SESSION_REFRESH_KEY);
  },

  setRefreshToken(token: string | null): void {
    if (typeof window === 'undefined') return;
    if (token) {
      window.sessionStorage.setItem(SESSION_REFRESH_KEY, token);
    } else {
      window.sessionStorage.removeItem(SESSION_REFRESH_KEY);
    }
  },

  getUser(): AuthUserDto | null {
    if (typeof window === 'undefined') return null;
    const raw = window.sessionStorage.getItem(SESSION_USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUserDto;
    } catch {
      return null;
    }
  },

  setUser(user: AuthUserDto | null): void {
    if (typeof window === 'undefined') return;
    if (user) {
      window.sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
    } else {
      window.sessionStorage.removeItem(SESSION_USER_KEY);
    }
  },

  clear(): void {
    inMemoryAccessToken = null;
    if (typeof window === 'undefined') return;
    window.sessionStorage.removeItem(SESSION_REFRESH_KEY);
    window.sessionStorage.removeItem(SESSION_USER_KEY);
  },
};
