import { apiRequest } from '@/lib/api-client';

export const authService = {
  async forgotPassword(email: string): Promise<{ message: string }> {
    const res = await apiRequest<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: { email },
      skipAuth: true,
    });
    return res.data;
  },

  async resetPassword(token: string, newPassword: string): Promise<{ passwordReset: boolean }> {
    const res = await apiRequest<{ passwordReset: boolean }>('/auth/reset-password', {
      method: 'POST',
      body: { token, newPassword },
      skipAuth: true,
    });
    return res.data;
  },
};
