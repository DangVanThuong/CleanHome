import type {
  AuthenticatedPrincipal,
  PaginationMeta,
  StaffAssignmentDto,
  StaffAvailabilityDto,
  StaffJobNoteDto,
  StaffLeaveRequestDto,
  StaffProfileDto,
  StaffSkillDto,
  StaffWorkStatus,
} from '@cleanhome/contracts';
import { AppHttpError } from '@cleanhome/shared';
import type { StaffOrderClient } from './order-client.js';
import type { StaffRepository } from './repository.js';
import type {
  AvailabilitySlotInput,
  CreateSkillInput,
  CreateStaffInput,
  ListStaffQuery,
  UpdateSkillInput,
  UpdateStaffInput,
} from './validation.js';

export class StaffService {
  private readonly repository: StaffRepository;
  private readonly orderClient: StaffOrderClient;

  constructor(repository: StaffRepository, orderClient: StaffOrderClient) {
    this.repository = repository;
    this.orderClient = orderClient;
  }

  public listStaff(
    query: ListStaffQuery,
  ): Promise<{ items: StaffProfileDto[]; meta: PaginationMeta }> {
    return this.repository.listStaff(query);
  }

  public createStaff(input: CreateStaffInput): Promise<StaffProfileDto> {
    return this.repository.createStaff(input);
  }

  public getStaffById(id: number): Promise<StaffProfileDto> {
    return this.repository.getStaffById(id);
  }

  public updateStaffById(id: number, patch: UpdateStaffInput): Promise<StaffProfileDto> {
    return this.repository.updateStaffById(id, patch);
  }

  public updateStaffStatus(id: number, status: StaffWorkStatus): Promise<StaffProfileDto> {
    return this.repository.updateStaffStatus(id, status);
  }

  public getMyProfile(principal: AuthenticatedPrincipal): Promise<StaffProfileDto> {
    return this.repository.getMyProfile(principal.userId);
  }

  public async updateMyProfile(
    principal: AuthenticatedPrincipal,
    patch: UpdateStaffInput,
  ): Promise<StaffProfileDto> {
    const staffId = await this.repository.getStaffIdByUserId(principal.userId);
    return this.repository.updateStaffById(staffId, patch);
  }

  public listSkills(): Promise<StaffSkillDto[]> {
    return this.repository.listSkills();
  }

  public createSkill(input: CreateSkillInput): Promise<StaffSkillDto> {
    return this.repository.createSkill(input);
  }

  public updateSkill(id: number, patch: UpdateSkillInput): Promise<StaffSkillDto> {
    return this.repository.updateSkill(id, patch);
  }

  public deleteSkill(id: number): Promise<{ deleted: boolean; id: number }> {
    return this.repository.deleteSkill(id);
  }

  public assignSkillsToStaff(
    staffId: number,
    skills: Array<{ skillId: number; proficiencyLevel: 'BASIC' | 'INTERMEDIATE' | 'EXPERT' }>,
  ): Promise<StaffSkillDto[]> {
    return this.repository.assignSkillsToStaff(staffId, skills);
  }

  public async getMySchedule(principal: AuthenticatedPrincipal): Promise<StaffAvailabilityDto[]> {
    const staffId = await this.repository.getStaffIdByUserId(principal.userId);
    return this.repository.getWeeklySchedule(staffId);
  }

  public async replaceMySchedule(
    principal: AuthenticatedPrincipal,
    slots: AvailabilitySlotInput[],
  ): Promise<StaffAvailabilityDto[]> {
    const staffId = await this.repository.getStaffIdByUserId(principal.userId);
    return this.repository.replaceWeeklySchedule(staffId, slots);
  }

  public getStaffSchedule(staffId: number): Promise<StaffAvailabilityDto[]> {
    return this.repository.getWeeklySchedule(staffId);
  }

  public async createMyLeaveRequest(
    principal: AuthenticatedPrincipal,
    startAt: Date,
    endAt: Date,
    reason: string,
  ): Promise<StaffLeaveRequestDto> {
    const staffId = await this.repository.getStaffIdByUserId(principal.userId);
    return this.repository.createLeaveRequest(staffId, startAt, endAt, reason);
  }

  public async listMyLeaveRequests(
    principal: AuthenticatedPrincipal,
  ): Promise<StaffLeaveRequestDto[]> {
    const staffId = await this.repository.getStaffIdByUserId(principal.userId);
    return this.repository.listMyLeaveRequests(staffId);
  }

  public reviewLeaveRequest(
    leaveId: number,
    principal: AuthenticatedPrincipal,
    status: 'APPROVED' | 'REJECTED',
    reviewNote: string | null,
  ): Promise<StaffLeaveRequestDto> {
    return this.repository.reviewLeaveRequest(leaveId, principal.userId, status, reviewNote);
  }

  public listAssignments(): Promise<StaffAssignmentDto[]> {
    return this.repository.listAssignments();
  }

  public async listMyAssignments(principal: AuthenticatedPrincipal): Promise<StaffAssignmentDto[]> {
    const staffId = await this.repository.getStaffIdByUserId(principal.userId);
    return this.repository.listAssignments(staffId);
  }

  public async createAssignment(
    principal: AuthenticatedPrincipal,
    authorizationHeader: string,
    input: { serviceOrderId: number; staffId: number; note: string | null },
  ): Promise<StaffAssignmentDto> {
    const order = await this.orderClient.fetchServiceOrderForAssignment(
      authorizationHeader,
      input.serviceOrderId,
    );
    if (order.orderStatus !== 'CONFIRMED' && order.orderStatus !== 'ASSIGNED') {
      throw new AppHttpError(
        400,
        'INVALID_ORDER_STATUS',
        `Service order must be CONFIRMED or ASSIGNED before assigning staff (current: ${order.orderStatus}).`,
      );
    }

    const assignment = await this.repository.createAssignment(input.staffId, order, input.note);

    if (order.orderStatus === 'CONFIRMED') {
      await this.orderClient.syncServiceOrderStatus(
        order.id,
        'ASSIGNED',
        principal.userId,
        `Assigned to staff #${input.staffId}`,
      );
    }
    return assignment;
  }

  public async reassignAssignment(
    assignmentId: number,
    authorizationHeader: string,
    input: { staffId: number; note: string | null },
  ): Promise<StaffAssignmentDto> {
    const all = await this.repository.listAssignments();
    const existing = all.find((a) => a.id === assignmentId);
    if (!existing) {
      throw new AppHttpError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found.');
    }
    const order = await this.orderClient.fetchServiceOrderForAssignment(
      authorizationHeader,
      existing.serviceOrderId,
    );
    return this.repository.reassignAssignment(assignmentId, input.staffId, order, input.note);
  }

  public cancelAssignment(assignmentId: number): Promise<{ cancelled: boolean; id: number }> {
    return this.repository.cancelAssignment(assignmentId);
  }

  public async getMyJobDetail(
    principal: AuthenticatedPrincipal,
    scheduleId: number,
  ): Promise<StaffAssignmentDto> {
    const staffId = await this.repository.getStaffIdByUserId(principal.userId);
    return this.repository.getMyJobDetail(staffId, scheduleId);
  }

  public async updateMyJobStatus(
    principal: AuthenticatedPrincipal,
    scheduleId: number,
    status: 'ACCEPTED' | 'IN_PROGRESS' | 'COMPLETED',
    note: string | null,
  ): Promise<StaffAssignmentDto> {
    const staffId = await this.repository.getStaffIdByUserId(principal.userId);
    const updated = await this.repository.updateMyJobStatus(staffId, scheduleId, status, note);

    if (status === 'IN_PROGRESS' || status === 'COMPLETED') {
      await this.orderClient.syncServiceOrderStatus(
        updated.serviceOrderId,
        status,
        principal.userId,
        note ?? `Staff updated job status to ${status}`,
      );
    }
    return updated;
  }

  public async addMyJobNote(
    principal: AuthenticatedPrincipal,
    scheduleId: number,
    note: string,
  ): Promise<StaffJobNoteDto> {
    const staffId = await this.repository.getStaffIdByUserId(principal.userId);
    return this.repository.addMyJobNote(staffId, scheduleId, note);
  }
}
