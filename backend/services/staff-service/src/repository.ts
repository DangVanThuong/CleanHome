import type {
  PaginationMeta,
  ServiceOrderDto,
  StaffAssignmentDto,
  StaffAvailabilityDto,
  StaffJobNoteDto,
  StaffLeaveRequestDto,
  StaffLeaveStatus,
  StaffProfileDto,
  StaffScheduleStatus,
  StaffSkillDto,
  StaffWorkStatus,
} from '@cleanhome/contracts';
import {
  AppHttpError,
  type IsolatedMysqlDatabase,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from '@cleanhome/shared';
import type {
  AvailabilitySlotInput,
  CreateSkillInput,
  CreateStaffInput,
  ListStaffQuery,
  UpdateSkillInput,
  UpdateStaffInput,
} from './validation.js';

interface StaffProfileRow extends RowDataPacket {
  id: number;
  user_id: number;
  staff_code: string;
  full_name: string;
  phone: string;
  email: string | null;
  service_zone: string;
  bio: string | null;
  avatar_url: string | null;
  experience_years: number;
  verification_status: 'PENDING' | 'VERIFIED' | 'REJECTED';
  work_status: StaffWorkStatus;
  is_accepting_jobs: number;
  joined_at: Date | string;
  created_at: Date;
  updated_at: Date;
}

interface SkillRow extends RowDataPacket {
  id: number;
  code: string;
  name: string;
  description: string | null;
  service_code: string | null;
  is_active: number;
  proficiency_level?: 'BASIC' | 'INTERMEDIATE' | 'EXPERT';
}

interface AvailabilityRow extends RowDataPacket {
  id: number;
  staff_id: number;
  day_of_week: number | null;
  specific_date: Date | string | null;
  start_time: string;
  end_time: string;
  availability_status: 'AVAILABLE' | 'UNAVAILABLE';
  note: string | null;
}

interface LeaveRequestRow extends RowDataPacket {
  id: number;
  staff_id: number;
  start_at: Date;
  end_at: Date;
  reason: string;
  status: StaffLeaveStatus;
  reviewed_by_user_id: number | null;
  reviewed_at: Date | null;
  review_note: string | null;
  created_at: Date;
}

interface ScheduleRow extends RowDataPacket {
  id: number;
  staff_id: number;
  service_order_id: number;
  service_order_code: string;
  scheduled_start_at: Date;
  scheduled_end_at: Date;
  schedule_status: StaffScheduleStatus;
  customer_address_summary: string;
  created_at: Date;
  updated_at: Date;
}

interface JobNoteRow extends RowDataPacket {
  id: number;
  schedule_id: number;
  staff_id: number;
  service_order_id: number;
  note: string;
  created_at: Date;
}

function getMysqlErrorCode(err: unknown): string {
  return err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
}

function formatDateOnly(val: Date | string): string {
  return typeof val === 'string' ? val.slice(0, 10) : val.toISOString().slice(0, 10);
}

export class StaffRepository {
  private readonly db: IsolatedMysqlDatabase;

  constructor(db: IsolatedMysqlDatabase) {
    this.db = db;
  }

  private mapProfile(row: StaffProfileRow, skills?: StaffSkillDto[]): StaffProfileDto {
    return {
      id: Number(row.id),
      userId: Number(row.user_id),
      staffCode: String(row.staff_code),
      fullName: String(row.full_name),
      phone: String(row.phone),
      email: row.email === null ? null : String(row.email),
      serviceZone: String(row.service_zone),
      bio: row.bio === null ? null : String(row.bio),
      avatarUrl: row.avatar_url === null ? null : String(row.avatar_url),
      experienceYears: Number(row.experience_years),
      verificationStatus: row.verification_status,
      workStatus: row.work_status,
      isAcceptingJobs: Number(row.is_accepting_jobs) === 1,
      joinedAt: formatDateOnly(row.joined_at),
      ...(skills ? { skills } : {}),
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  private mapSkill(row: SkillRow): StaffSkillDto {
    return {
      id: Number(row.id),
      code: String(row.code),
      name: String(row.name),
      description: row.description === null ? null : String(row.description),
      serviceCode: row.service_code === null ? null : String(row.service_code),
      isActive: Number(row.is_active) === 1,
      ...(row.proficiency_level ? { proficiencyLevel: row.proficiency_level } : {}),
    };
  }

  private mapAvailability(row: AvailabilityRow): StaffAvailabilityDto {
    return {
      id: Number(row.id),
      staffId: Number(row.staff_id),
      dayOfWeek: row.day_of_week === null ? null : Number(row.day_of_week),
      specificDate: row.specific_date === null ? null : formatDateOnly(row.specific_date),
      startTime: String(row.start_time),
      endTime: String(row.end_time),
      availabilityStatus: row.availability_status,
      note: row.note === null ? null : String(row.note),
    };
  }

  private mapLeave(row: LeaveRequestRow): StaffLeaveRequestDto {
    return {
      id: Number(row.id),
      staffId: Number(row.staff_id),
      startAt: new Date(row.start_at).toISOString(),
      endAt: new Date(row.end_at).toISOString(),
      reason: String(row.reason),
      status: row.status,
      reviewedByUserId: row.reviewed_by_user_id === null ? null : Number(row.reviewed_by_user_id),
      reviewedAt: row.reviewed_at === null ? null : new Date(row.reviewed_at).toISOString(),
      reviewNote: row.review_note === null ? null : String(row.review_note),
      createdAt: new Date(row.created_at).toISOString(),
    };
  }

  private mapAssignment(row: ScheduleRow, notes?: StaffJobNoteDto[]): StaffAssignmentDto {
    return {
      id: Number(row.id),
      staffId: Number(row.staff_id),
      serviceOrderId: Number(row.service_order_id),
      serviceOrderCode: String(row.service_order_code),
      scheduledStartAt: new Date(row.scheduled_start_at).toISOString(),
      scheduledEndAt: new Date(row.scheduled_end_at).toISOString(),
      scheduleStatus: row.schedule_status,
      customerAddressSummary: String(row.customer_address_summary),
      ...(notes ? { notes } : {}),
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  private mapJobNote(row: JobNoteRow): StaffJobNoteDto {
    return {
      id: Number(row.id),
      scheduleId: Number(row.schedule_id),
      staffId: Number(row.staff_id),
      serviceOrderId: Number(row.service_order_id),
      note: String(row.note),
      createdAt: new Date(row.created_at).toISOString(),
    };
  }

  private async getStaffSkillsInternal(
    conn: PoolConnection | IsolatedMysqlDatabase,
    staffId: number,
  ): Promise<StaffSkillDto[]> {
    const sql = `
      SELECT s.id, s.code, s.name, s.description, s.service_code, s.is_active, sps.proficiency_level
      FROM staff_profile_skills sps
      INNER JOIN staff_skills s ON s.id = sps.skill_id
      WHERE sps.staff_id = ? AND s.deleted_at IS NULL
      ORDER BY s.id ASC
    `;
    const rows =
      'queryRows' in conn
        ? await conn.queryRows<SkillRow[]>(sql, [staffId])
        : (await conn.execute<SkillRow[]>(sql, [staffId]))[0];
    return rows.map((r) => this.mapSkill(r));
  }

  public async getStaffIdByUserId(userId: number): Promise<number> {
    const rows = await this.db.queryRows<RowDataPacket[]>(
      'SELECT id FROM staff_profiles WHERE user_id = ? AND deleted_at IS NULL LIMIT 1',
      [userId],
    );
    if (rows.length === 0) {
      throw new AppHttpError(404, 'STAFF_NOT_FOUND', 'Staff profile not found for this user.');
    }
    return Number(rows[0].id);
  }

  // ---------------------------------------------------------------------------
  // Staff Profiles (ADMIN & STAFF)
  // ---------------------------------------------------------------------------

  public async listStaff(
    query: ListStaffQuery,
  ): Promise<{ items: StaffProfileDto[]; meta: PaginationMeta }> {
    const conditions: string[] = ['p.deleted_at IS NULL'];
    const params: (string | number)[] = [];
    let joinSql = '';

    if (query.workStatus) {
      conditions.push('p.work_status = ?');
      params.push(query.workStatus);
    }
    if (query.search) {
      conditions.push('(p.full_name LIKE ? OR p.staff_code LIKE ? OR p.phone LIKE ?)');
      const like = `%${query.search}%`;
      params.push(like, like, like);
    }
    if (query.skillCode) {
      joinSql = `
        INNER JOIN staff_profile_skills sps ON sps.staff_id = p.id
        INNER JOIN staff_skills sk ON sk.id = sps.skill_id AND sk.code = ? AND sk.deleted_at IS NULL
      `;
      params.unshift(query.skillCode);
    }

    const whereSql = conditions.join(' AND ');
    const countRows = await this.db.queryRows<RowDataPacket[]>(
      `SELECT COUNT(DISTINCT p.id) AS total FROM staff_profiles p ${joinSql} WHERE ${whereSql}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);
    const offset = (query.page - 1) * query.limit;

    const rows = await this.db.queryRows<StaffProfileRow[]>(
      `SELECT DISTINCT p.* FROM staff_profiles p ${joinSql}
       WHERE ${whereSql}
       ORDER BY p.id DESC
       LIMIT ${Number(query.limit)} OFFSET ${Number(offset)}`,
      params,
    );

    const items = await Promise.all(
      rows.map(async (row) =>
        this.mapProfile(row, await this.getStaffSkillsInternal(this.db, Number(row.id))),
      ),
    );

    return {
      items,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  }

  public async getStaffById(staffId: number): Promise<StaffProfileDto> {
    const rows = await this.db.queryRows<StaffProfileRow[]>(
      'SELECT * FROM staff_profiles WHERE id = ? AND deleted_at IS NULL LIMIT 1',
      [staffId],
    );
    if (rows.length === 0) {
      throw new AppHttpError(404, 'STAFF_NOT_FOUND', 'Staff profile not found.');
    }
    const skills = await this.getStaffSkillsInternal(this.db, staffId);
    return this.mapProfile(rows[0], skills);
  }

  public async getMyProfile(userId: number): Promise<StaffProfileDto> {
    const staffId = await this.getStaffIdByUserId(userId);
    return this.getStaffById(staffId);
  }

  public async createStaff(input: CreateStaffInput): Promise<StaffProfileDto> {
    try {
      const result = await this.db.executeMutation(
        `INSERT INTO staff_profiles (
           user_id, staff_code, full_name, phone, email, service_zone,
           bio, avatar_url, experience_years, verification_status,
           work_status, is_accepting_jobs, joined_at
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'VERIFIED', ?, ?, ?)`,
        [
          input.userId,
          input.staffCode,
          input.fullName,
          input.phone,
          input.email,
          input.serviceZone,
          input.bio,
          input.avatarUrl,
          input.experienceYears,
          input.workStatus,
          input.isAcceptingJobs ? 1 : 0,
          input.joinedAt,
        ],
      );
      return this.getStaffById(result.insertId);
    } catch (err) {
      if (getMysqlErrorCode(err) === 'ER_DUP_ENTRY') {
        throw new AppHttpError(
          409,
          'STAFF_CONFLICT',
          'A staff profile with the same userId, staffCode, phone, or email already exists.',
        );
      }
      throw err;
    }
  }

  public async updateStaffById(staffId: number, patch: UpdateStaffInput): Promise<StaffProfileDto> {
    await this.getStaffById(staffId);
    const clauses: string[] = [];
    const values: (string | number | null)[] = [];

    if (patch.fullName !== undefined) {
      clauses.push('full_name = ?');
      values.push(patch.fullName);
    }
    if (patch.phone !== undefined) {
      clauses.push('phone = ?');
      values.push(patch.phone);
    }
    if (patch.email !== undefined) {
      clauses.push('email = ?');
      values.push(patch.email);
    }
    if (patch.serviceZone !== undefined) {
      clauses.push('service_zone = ?');
      values.push(patch.serviceZone);
    }
    if (patch.bio !== undefined) {
      clauses.push('bio = ?');
      values.push(patch.bio);
    }
    if (patch.avatarUrl !== undefined) {
      clauses.push('avatar_url = ?');
      values.push(patch.avatarUrl);
    }
    if (patch.experienceYears !== undefined) {
      clauses.push('experience_years = ?');
      values.push(patch.experienceYears);
    }
    if (patch.isAcceptingJobs !== undefined) {
      clauses.push('is_accepting_jobs = ?');
      values.push(patch.isAcceptingJobs ? 1 : 0);
    }

    values.push(staffId);
    try {
      await this.db.executeMutation(
        `UPDATE staff_profiles SET ${clauses.join(', ')} WHERE id = ?`,
        values,
      );
    } catch (err) {
      if (getMysqlErrorCode(err) === 'ER_DUP_ENTRY') {
        throw new AppHttpError(409, 'STAFF_CONFLICT', 'Duplicate phone or email.');
      }
      throw err;
    }
    return this.getStaffById(staffId);
  }

  public async updateStaffStatus(
    staffId: number,
    status: StaffWorkStatus,
  ): Promise<StaffProfileDto> {
    await this.getStaffById(staffId);
    await this.db.executeMutation('UPDATE staff_profiles SET work_status = ? WHERE id = ?', [
      status,
      staffId,
    ]);
    return this.getStaffById(staffId);
  }

  // ---------------------------------------------------------------------------
  // Skills
  // ---------------------------------------------------------------------------

  public async listSkills(): Promise<StaffSkillDto[]> {
    const rows = await this.db.queryRows<SkillRow[]>(
      'SELECT * FROM staff_skills WHERE deleted_at IS NULL ORDER BY id ASC',
    );
    return rows.map((r) => this.mapSkill(r));
  }

  public async createSkill(input: CreateSkillInput): Promise<StaffSkillDto> {
    try {
      const res = await this.db.executeMutation(
        `INSERT INTO staff_skills (code, name, description, service_code, is_active)
         VALUES (?, ?, ?, ?, ?)`,
        [input.code, input.name, input.description, input.serviceCode, input.isActive ? 1 : 0],
      );
      const rows = await this.db.queryRows<SkillRow[]>('SELECT * FROM staff_skills WHERE id = ?', [
        res.insertId,
      ]);
      return this.mapSkill(rows[0]);
    } catch (err) {
      if (getMysqlErrorCode(err) === 'ER_DUP_ENTRY') {
        throw new AppHttpError(409, 'SKILL_CONFLICT', 'Skill code already exists.');
      }
      throw err;
    }
  }

  public async updateSkill(skillId: number, patch: UpdateSkillInput): Promise<StaffSkillDto> {
    const existing = await this.db.queryRows<SkillRow[]>(
      'SELECT * FROM staff_skills WHERE id = ? AND deleted_at IS NULL LIMIT 1',
      [skillId],
    );
    if (existing.length === 0) {
      throw new AppHttpError(404, 'SKILL_NOT_FOUND', 'Skill not found.');
    }
    const clauses: string[] = [];
    const values: (string | number | null)[] = [];
    if (patch.name !== undefined) {
      clauses.push('name = ?');
      values.push(patch.name);
    }
    if (patch.description !== undefined) {
      clauses.push('description = ?');
      values.push(patch.description);
    }
    if (patch.serviceCode !== undefined) {
      clauses.push('service_code = ?');
      values.push(patch.serviceCode);
    }
    if (patch.isActive !== undefined) {
      clauses.push('is_active = ?');
      values.push(patch.isActive ? 1 : 0);
    }
    values.push(skillId);
    await this.db.executeMutation(
      `UPDATE staff_skills SET ${clauses.join(', ')} WHERE id = ?`,
      values,
    );
    const updated = await this.db.queryRows<SkillRow[]>('SELECT * FROM staff_skills WHERE id = ?', [
      skillId,
    ]);
    return this.mapSkill(updated[0]);
  }

  public async deleteSkill(skillId: number): Promise<{ deleted: boolean; id: number }> {
    const existing = await this.db.queryRows<RowDataPacket[]>(
      'SELECT id FROM staff_skills WHERE id = ? AND deleted_at IS NULL LIMIT 1',
      [skillId],
    );
    if (existing.length === 0) {
      throw new AppHttpError(404, 'SKILL_NOT_FOUND', 'Skill not found.');
    }
    await this.db.executeMutation(
      'UPDATE staff_skills SET deleted_at = UTC_TIMESTAMP(3), is_active = 0 WHERE id = ?',
      [skillId],
    );
    return { deleted: true, id: skillId };
  }

  public async assignSkillsToStaff(
    staffId: number,
    skills: Array<{ skillId: number; proficiencyLevel: 'BASIC' | 'INTERMEDIATE' | 'EXPERT' }>,
  ): Promise<StaffSkillDto[]> {
    return this.db.withTransaction(async (conn) => {
      const [staffRows] = await conn.execute<RowDataPacket[]>(
        'SELECT id FROM staff_profiles WHERE id = ? AND deleted_at IS NULL FOR UPDATE',
        [staffId],
      );
      if (staffRows.length === 0) {
        throw new AppHttpError(404, 'STAFF_NOT_FOUND', 'Staff profile not found.');
      }
      await conn.execute('DELETE FROM staff_profile_skills WHERE staff_id = ?', [staffId]);

      for (const item of skills) {
        const [skillRows] = await conn.execute<RowDataPacket[]>(
          'SELECT id FROM staff_skills WHERE id = ? AND deleted_at IS NULL LIMIT 1',
          [item.skillId],
        );
        if (skillRows.length === 0) {
          throw new AppHttpError(404, 'SKILL_NOT_FOUND', `Skill #${item.skillId} not found.`);
        }
        await conn.execute(
          `INSERT INTO staff_profile_skills (staff_id, skill_id, proficiency_level)
           VALUES (?, ?, ?)`,
          [staffId, item.skillId, item.proficiencyLevel],
        );
      }
      return this.getStaffSkillsInternal(conn, staffId);
    });
  }

  // ---------------------------------------------------------------------------
  // Schedules & Leave Requests
  // ---------------------------------------------------------------------------

  public async getWeeklySchedule(staffId: number): Promise<StaffAvailabilityDto[]> {
    await this.getStaffById(staffId);
    const rows = await this.db.queryRows<AvailabilityRow[]>(
      `SELECT * FROM staff_availability
       WHERE staff_id = ? AND day_of_week IS NOT NULL
       ORDER BY day_of_week ASC, start_time ASC`,
      [staffId],
    );
    return rows.map((r) => this.mapAvailability(r));
  }

  public async replaceWeeklySchedule(
    staffId: number,
    slots: AvailabilitySlotInput[],
  ): Promise<StaffAvailabilityDto[]> {
    return this.db.withTransaction(async (conn) => {
      await conn.execute(
        'DELETE FROM staff_availability WHERE staff_id = ? AND day_of_week IS NOT NULL',
        [staffId],
      );
      for (const slot of slots) {
        await conn.execute(
          `INSERT INTO staff_availability (
             staff_id, day_of_week, start_time, end_time, availability_status, note
           )
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            staffId,
            slot.dayOfWeek,
            slot.startTime,
            slot.endTime,
            slot.availabilityStatus,
            slot.note,
          ],
        );
      }
      const [rows] = await conn.execute<AvailabilityRow[]>(
        `SELECT * FROM staff_availability
         WHERE staff_id = ? AND day_of_week IS NOT NULL
         ORDER BY day_of_week ASC, start_time ASC`,
        [staffId],
      );
      return rows.map((r) => this.mapAvailability(r));
    });
  }

  public async createLeaveRequest(
    staffId: number,
    startAt: Date,
    endAt: Date,
    reason: string,
  ): Promise<StaffLeaveRequestDto> {
    const res = await this.db.executeMutation(
      `INSERT INTO staff_leave_requests (staff_id, start_at, end_at, reason, status)
       VALUES (?, ?, ?, ?, 'PENDING')`,
      [staffId, startAt, endAt, reason],
    );
    const rows = await this.db.queryRows<LeaveRequestRow[]>(
      'SELECT * FROM staff_leave_requests WHERE id = ?',
      [res.insertId],
    );
    return this.mapLeave(rows[0]);
  }

  public async listMyLeaveRequests(staffId: number): Promise<StaffLeaveRequestDto[]> {
    const rows = await this.db.queryRows<LeaveRequestRow[]>(
      'SELECT * FROM staff_leave_requests WHERE staff_id = ? ORDER BY id DESC',
      [staffId],
    );
    return rows.map((r) => this.mapLeave(r));
  }

  public async reviewLeaveRequest(
    leaveId: number,
    reviewerUserId: number,
    status: 'APPROVED' | 'REJECTED',
    reviewNote: string | null,
  ): Promise<StaffLeaveRequestDto> {
    return this.db.withTransaction(async (conn) => {
      const [rows] = await conn.execute<LeaveRequestRow[]>(
        'SELECT * FROM staff_leave_requests WHERE id = ? FOR UPDATE',
        [leaveId],
      );
      if (rows.length === 0) {
        throw new AppHttpError(404, 'LEAVE_REQUEST_NOT_FOUND', 'Leave request not found.');
      }
      if (rows[0].status !== 'PENDING') {
        throw new AppHttpError(
          400,
          'INVALID_LEAVE_TRANSITION',
          `Leave request is already "${rows[0].status}".`,
        );
      }
      await conn.execute(
        `UPDATE staff_leave_requests
         SET status = ?, reviewed_by_user_id = ?, reviewed_at = UTC_TIMESTAMP(3), review_note = ?
         WHERE id = ?`,
        [status, reviewerUserId, reviewNote, leaveId],
      );
      const [updated] = await conn.execute<LeaveRequestRow[]>(
        'SELECT * FROM staff_leave_requests WHERE id = ?',
        [leaveId],
      );
      return this.mapLeave(updated[0]);
    });
  }

  // ---------------------------------------------------------------------------
  // Assignments & Job Execution
  // ---------------------------------------------------------------------------

  private async verifyStaffEligibleForOrder(
    conn: PoolConnection,
    staffId: number,
    order: ServiceOrderDto,
  ): Promise<void> {
    const [staffRows] = await conn.execute<StaffProfileRow[]>(
      'SELECT * FROM staff_profiles WHERE id = ? AND deleted_at IS NULL FOR UPDATE',
      [staffId],
    );
    if (staffRows.length === 0) {
      throw new AppHttpError(404, 'STAFF_NOT_FOUND', 'Staff profile not found.');
    }
    const staff = staffRows[0];
    if (staff.work_status !== 'ACTIVE' || Number(staff.is_accepting_jobs) !== 1) {
      throw new AppHttpError(
        400,
        'STAFF_UNAVAILABLE',
        'Staff member is not active or not accepting jobs.',
      );
    }

    // Check required skills if any skill in staff_skills maps to the serviceCodeSnapshot
    const serviceCodes = [...new Set(order.items.map((i) => i.serviceCodeSnapshot))];
    if (serviceCodes.length > 0) {
      const ph = serviceCodes.map(() => '?').join(', ');
      const [requiredSkills] = await conn.execute<RowDataPacket[]>(
        `SELECT id, service_code FROM staff_skills
         WHERE service_code IN (${ph}) AND is_active = 1 AND deleted_at IS NULL`,
        serviceCodes,
      );
      if (requiredSkills.length > 0) {
        const [staffSkills] = await conn.execute<RowDataPacket[]>(
          'SELECT skill_id FROM staff_profile_skills WHERE staff_id = ?',
          [staffId],
        );
        const ownedIds = new Set(staffSkills.map((s) => Number(s.skill_id)));
        const hasMatch = requiredSkills.some((req) => ownedIds.has(Number(req.id)));
        if (!hasMatch) {
          throw new AppHttpError(
            400,
            'STAFF_SKILL_MISMATCH',
            'Staff member does not have the required skill for this service.',
          );
        }
      }
    }

    const startAt = new Date(order.scheduledStartAt);
    const endAt = new Date(order.scheduledEndAt);

    // Check approved leave conflict
    const [leaveRows] = await conn.execute<RowDataPacket[]>(
      `SELECT id FROM staff_leave_requests
       WHERE staff_id = ? AND status = 'APPROVED' AND start_at < ? AND end_at > ?
       LIMIT 1`,
      [staffId, endAt, startAt],
    );
    if (leaveRows.length > 0) {
      throw new AppHttpError(
        400,
        'STAFF_ON_LEAVE',
        'Staff member has an approved leave during the scheduled service window.',
      );
    }

    // Check overlapping active schedule
    const [conflictRows] = await conn.execute<RowDataPacket[]>(
      `SELECT id FROM staff_schedules
       WHERE staff_id = ?
         AND schedule_status IN ('ASSIGNED', 'ACCEPTED', 'IN_PROGRESS')
         AND scheduled_start_at < ?
         AND scheduled_end_at > ?
       LIMIT 1`,
      [staffId, endAt, startAt],
    );
    if (conflictRows.length > 0) {
      throw new AppHttpError(
        409,
        'STAFF_SCHEDULE_CONFLICT',
        'Staff member already has an overlapping assignment in this time window.',
      );
    }
  }

  public async createAssignment(
    staffId: number,
    order: ServiceOrderDto,
    note: string | null,
  ): Promise<StaffAssignmentDto> {
    return this.db.withTransaction(async (conn) => {
      await this.verifyStaffEligibleForOrder(conn, staffId, order);

      const startAt = new Date(order.scheduledStartAt);
      const endAt = new Date(order.scheduledEndAt);
      const addrSummary = order.address?.fullAddress ?? 'N/A';

      let scheduleId: number;
      try {
        const [res] = await conn.execute<ResultSetHeader>(
          `INSERT INTO staff_schedules (
             staff_id, service_order_id, service_order_code,
             scheduled_start_at, scheduled_end_at, schedule_status, customer_address_summary
           )
           VALUES (?, ?, ?, ?, ?, 'ASSIGNED', ?)`,
          [staffId, order.id, order.orderCode, startAt, endAt, addrSummary],
        );
        scheduleId = res.insertId;
      } catch (err) {
        if (getMysqlErrorCode(err) === 'ER_DUP_ENTRY') {
          throw new AppHttpError(
            409,
            'ASSIGNMENT_ALREADY_EXISTS',
            'This staff member is already assigned to this service order.',
          );
        }
        throw err;
      }

      await conn.execute(
        `INSERT INTO staff_service_history (
           staff_id, service_order_id, service_order_code, event_type, note
         )
         VALUES (?, ?, ?, 'JOB_ASSIGNED', ?)`,
        [staffId, order.id, order.orderCode, note ?? 'Assigned by ADMIN'],
      );

      const [rows] = await conn.execute<ScheduleRow[]>(
        'SELECT * FROM staff_schedules WHERE id = ?',
        [scheduleId],
      );
      return this.mapAssignment(rows[0]);
    });
  }

  public async listAssignments(staffIdFilter?: number): Promise<StaffAssignmentDto[]> {
    const sql =
      staffIdFilter !== undefined
        ? 'SELECT * FROM staff_schedules WHERE staff_id = ? ORDER BY scheduled_start_at DESC, id DESC'
        : 'SELECT * FROM staff_schedules ORDER BY scheduled_start_at DESC, id DESC';
    const params = staffIdFilter !== undefined ? [staffIdFilter] : [];
    const rows = await this.db.queryRows<ScheduleRow[]>(sql, params);
    return rows.map((r) => this.mapAssignment(r));
  }

  public async reassignAssignment(
    assignmentId: number,
    newStaffId: number,
    order: ServiceOrderDto,
    note: string | null,
  ): Promise<StaffAssignmentDto> {
    return this.db.withTransaction(async (conn) => {
      const [existingRows] = await conn.execute<ScheduleRow[]>(
        'SELECT * FROM staff_schedules WHERE id = ? FOR UPDATE',
        [assignmentId],
      );
      if (existingRows.length === 0) {
        throw new AppHttpError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found.');
      }
      const existing = existingRows[0];

      await this.verifyStaffEligibleForOrder(conn, newStaffId, order);

      await conn.execute(
        `UPDATE staff_schedules SET staff_id = ?, schedule_status = 'ASSIGNED' WHERE id = ?`,
        [newStaffId, assignmentId],
      );

      await conn.execute(
        `INSERT INTO staff_service_history (
           staff_id, service_order_id, service_order_code, event_type, note
         )
         VALUES (?, ?, ?, 'JOB_REPLACED', ?)`,
        [
          Number(existing.staff_id),
          Number(existing.service_order_id),
          String(existing.service_order_code),
          note ?? `Reassigned to staff #${newStaffId}`,
        ],
      );
      await conn.execute(
        `INSERT INTO staff_service_history (
           staff_id, service_order_id, service_order_code, event_type, note
         )
         VALUES (?, ?, ?, 'JOB_ASSIGNED', ?)`,
        [
          newStaffId,
          Number(existing.service_order_id),
          String(existing.service_order_code),
          note ?? 'Assigned via reassignment',
        ],
      );

      const [updated] = await conn.execute<ScheduleRow[]>(
        'SELECT * FROM staff_schedules WHERE id = ?',
        [assignmentId],
      );
      return this.mapAssignment(updated[0]);
    });
  }

  public async cancelAssignment(assignmentId: number): Promise<{ cancelled: boolean; id: number }> {
    return this.db.withTransaction(async (conn) => {
      const [existingRows] = await conn.execute<ScheduleRow[]>(
        'SELECT * FROM staff_schedules WHERE id = ? FOR UPDATE',
        [assignmentId],
      );
      if (existingRows.length === 0) {
        throw new AppHttpError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found.');
      }
      const existing = existingRows[0];

      await conn.execute(`UPDATE staff_schedules SET schedule_status = 'CANCELLED' WHERE id = ?`, [
        assignmentId,
      ]);
      await conn.execute(
        `INSERT INTO staff_service_history (
           staff_id, service_order_id, service_order_code, event_type, note
         )
         VALUES (?, ?, ?, 'JOB_CANCELLED', 'Assignment cancelled by ADMIN')`,
        [
          Number(existing.staff_id),
          Number(existing.service_order_id),
          String(existing.service_order_code),
        ],
      );
      return { cancelled: true, id: assignmentId };
    });
  }

  public async getMyJobDetail(staffId: number, scheduleId: number): Promise<StaffAssignmentDto> {
    const rows = await this.db.queryRows<ScheduleRow[]>(
      'SELECT * FROM staff_schedules WHERE id = ? AND staff_id = ? LIMIT 1',
      [scheduleId, staffId],
    );
    if (rows.length === 0) {
      throw new AppHttpError(404, 'JOB_NOT_FOUND', 'Assigned job not found.');
    }
    const noteRows = await this.db.queryRows<JobNoteRow[]>(
      'SELECT * FROM staff_job_notes WHERE schedule_id = ? ORDER BY id ASC',
      [scheduleId],
    );
    return this.mapAssignment(
      rows[0],
      noteRows.map((n) => this.mapJobNote(n)),
    );
  }

  public async updateMyJobStatus(
    staffId: number,
    scheduleId: number,
    targetStatus: 'ACCEPTED' | 'IN_PROGRESS' | 'COMPLETED',
    note: string | null,
  ): Promise<StaffAssignmentDto> {
    return this.db.withTransaction(async (conn) => {
      const [rows] = await conn.execute<ScheduleRow[]>(
        'SELECT * FROM staff_schedules WHERE id = ? AND staff_id = ? FOR UPDATE',
        [scheduleId, staffId],
      );
      if (rows.length === 0) {
        throw new AppHttpError(404, 'JOB_NOT_FOUND', 'Assigned job not found.');
      }
      const current = rows[0].schedule_status;
      const validNext: Record<StaffScheduleStatus, readonly string[]> = {
        ASSIGNED: ['ACCEPTED', 'IN_PROGRESS'],
        ACCEPTED: ['IN_PROGRESS'],
        IN_PROGRESS: ['COMPLETED'],
        COMPLETED: [],
        CANCELLED: [],
      };
      if (!validNext[current]?.includes(targetStatus)) {
        throw new AppHttpError(
          400,
          'INVALID_JOB_TRANSITION',
          `Cannot transition job from "${current}" to "${targetStatus}".`,
        );
      }

      await conn.execute('UPDATE staff_schedules SET schedule_status = ? WHERE id = ?', [
        targetStatus,
        scheduleId,
      ]);

      const eventType =
        targetStatus === 'ACCEPTED'
          ? 'JOB_ACCEPTED'
          : targetStatus === 'IN_PROGRESS'
            ? 'JOB_STARTED'
            : 'JOB_COMPLETED';

      await conn.execute(
        `INSERT INTO staff_service_history (
           staff_id, service_order_id, service_order_code, event_type, note
         )
         VALUES (?, ?, ?, ?, ?)`,
        [
          staffId,
          Number(rows[0].service_order_id),
          String(rows[0].service_order_code),
          eventType,
          note,
        ],
      );

      const [updated] = await conn.execute<ScheduleRow[]>(
        'SELECT * FROM staff_schedules WHERE id = ?',
        [scheduleId],
      );
      return this.mapAssignment(updated[0]);
    });
  }

  public async addMyJobNote(
    staffId: number,
    scheduleId: number,
    note: string,
  ): Promise<StaffJobNoteDto> {
    const rows = await this.db.queryRows<ScheduleRow[]>(
      'SELECT id, service_order_id FROM staff_schedules WHERE id = ? AND staff_id = ? LIMIT 1',
      [scheduleId, staffId],
    );
    if (rows.length === 0) {
      throw new AppHttpError(404, 'JOB_NOT_FOUND', 'Assigned job not found.');
    }
    const res = await this.db.executeMutation(
      `INSERT INTO staff_job_notes (schedule_id, staff_id, service_order_id, note)
       VALUES (?, ?, ?, ?)`,
      [scheduleId, staffId, Number(rows[0].service_order_id), note],
    );
    const created = await this.db.queryRows<JobNoteRow[]>(
      'SELECT * FROM staff_job_notes WHERE id = ?',
      [res.insertId],
    );
    return this.mapJobNote(created[0]);
  }
}
