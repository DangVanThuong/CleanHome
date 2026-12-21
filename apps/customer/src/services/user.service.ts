import type { UserAddressDto, UserGender, UserProfileDto } from '@cleanhome/contracts';
import { apiRequest } from '@/lib/api-client';

export interface UpdateProfilePayload {
  fullName?: string;
  phone?: string | null;
  dateOfBirth?: string | null;
  gender?: UserGender;
  avatarUrl?: string | null;
}

export interface AddressFormPayload {
  recipientName: string;
  phone: string;
  province: string;
  district: string;
  ward: string;
  streetAddress: string;
  note?: string | null;
  isDefault?: boolean;
}

export const userService = {
  async getMyProfile(): Promise<UserProfileDto> {
    const res = await apiRequest<UserProfileDto>('/users/me');
    return res.data;
  },

  async updateMyProfile(patch: UpdateProfilePayload): Promise<UserProfileDto> {
    const res = await apiRequest<UserProfileDto>('/users/me', {
      method: 'PATCH',
      body: patch,
    });
    return res.data;
  },

  async listMyAddresses(): Promise<UserAddressDto[]> {
    const res = await apiRequest<UserAddressDto[]>('/users/me/addresses');
    return res.data;
  },

  async createMyAddress(payload: AddressFormPayload): Promise<UserAddressDto> {
    const res = await apiRequest<UserAddressDto>('/users/me/addresses', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async updateMyAddress(id: number, payload: Partial<AddressFormPayload>): Promise<UserAddressDto> {
    const res = await apiRequest<UserAddressDto>(`/users/me/addresses/${id}`, {
      method: 'PATCH',
      body: payload,
    });
    return res.data;
  },

  async deleteMyAddress(id: number): Promise<{ deleted: boolean; id: number }> {
    const res = await apiRequest<{ deleted: boolean; id: number }>(`/users/me/addresses/${id}`, {
      method: 'DELETE',
    });
    return res.data;
  },

  async setDefaultAddress(id: number): Promise<UserAddressDto> {
    const res = await apiRequest<UserAddressDto>(`/users/me/addresses/${id}/default`, {
      method: 'PATCH',
    });
    return res.data;
  },
};
