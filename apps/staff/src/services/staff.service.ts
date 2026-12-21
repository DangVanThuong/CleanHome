import type {
  PaginationMeta,
  StaffAssignmentDto,
  StaffAvailabilityDto,
  StaffJobNoteDto,
  StaffLeaveRequestDto,
  StaffProfileDto,
  StaffScheduleStatus,
} from '@cleanhome/contracts';
import { apiRequest } from '@/lib/api-client';

export const staffService = {
  async getMyProfile(): Promise<StaffProfileDto> {
    const res = await apiRequest<StaffProfileDto>('/staff/me');
    return res.data;
  },

  async updateMyProfile(patch: {
    phone?: string;
    bio?: string | null;
    avatarUrl?: string | null;
  }): Promise<StaffProfileDto> {
    const res = await apiRequest<StaffProfileDto>('/staff/me', {
      method: 'PATCH',
      body: patch,
    });
    return res.data;
  },

  async listMyJobs(params?: {
    page?: number;
    limit?: number;
    status?: StaffScheduleStatus;
  }): Promise<{ items: StaffAssignmentDto[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.status) query.set('status', params.status);
    const qs = query.toString();
    const res = await apiRequest<StaffAssignmentDto[]>(`/staff/me/jobs${qs ? `?${qs}` : ''}`);
    return {
      items: res.data,
      meta: (res.meta as unknown as PaginationMeta) ?? {
        page: params?.page ?? 1,
        limit: params?.limit ?? 20,
        total: res.data.length,
        totalPages: 1,
      },
    };
  },

  async getMyJobDetail(id: number): Promise<StaffAssignmentDto> {
    const res = await apiRequest<StaffAssignmentDto>(`/staff/me/jobs/${id}`);
    return res.data;
  },

  async updateJobStatus(
    id: number,
    status: 'IN_PROGRESS' | 'COMPLETED',
  ): Promise<StaffAssignmentDto> {
    const res = await apiRequest<StaffAssignmentDto>(`/staff/me/jobs/${id}/status`, {
      method: 'PATCH',
      body: { status },
    });
    return res.data;
  },

  async addJobNote(id: number, note: string): Promise<StaffJobNoteDto> {
    const res = await apiRequest<StaffJobNoteDto>(`/staff/me/jobs/${id}/notes`, {
      method: 'POST',
      body: { note },
    });
    return res.data;
  },

  async getMySchedule(): Promise<StaffAvailabilityDto[]> {
    const res = await apiRequest<StaffAvailabilityDto[]>('/staff/me/schedule');
    return res.data;
  },

  async listMyLeaveRequests(): Promise<StaffLeaveRequestDto[]> {
    const res = await apiRequest<StaffLeaveRequestDto[]>('/staff/me/leave-requests');
    return res.data;
  },

  async createLeaveRequest(payload: {
    startDate: string;
    endDate: string;
    reason: string;
  }): Promise<StaffLeaveRequestDto> {
    const startAt = `${payload.startDate}T08:00:00.000Z`;
    const endAt = `${payload.endDate}T18:00:00.000Z`;
    const res = await apiRequest<StaffLeaveRequestDto>('/staff/me/leave-requests', {
      method: 'POST',
      body: { startAt, endAt, reason: payload.reason },
    });
    return res.data;
  },
};
