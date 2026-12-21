import type { AuthTokensDto } from '@cleanhome/contracts';
import { apiRequest } from '@/lib/api-client';

export const staffAuthService = {
  async login(email: string, password: string): Promise<AuthTokensDto> {
    const res = await apiRequest<AuthTokensDto>('/auth/login', {
      method: 'POST',
      body: { email, password },
      skipAuth: true,
    });
    return res.data;
  },

  async refresh(refreshToken: string): Promise<AuthTokensDto> {
    const res = await apiRequest<AuthTokensDto>('/auth/refresh', {
      method: 'POST',
      body: { refreshToken },
      skipAuth: true,
    });
    return res.data;
  },

  async logout(refreshToken: string): Promise<void> {
    await apiRequest<unknown>('/auth/logout', {
      method: 'POST',
      body: { refreshToken },
    });
  },
};
