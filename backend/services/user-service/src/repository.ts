import type {
  AppRole,
  AuthenticatedPrincipal,
  PaginationMeta,
  UserAccountStatus,
  UserAddressDto,
  UserGender,
  UserProfileDto,
} from '@cleanhome/contracts';
import {
  AppHttpError,
  type IsolatedMysqlDatabase,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from '@cleanhome/shared';
import type {
  CreateAddressInput,
  ListUsersQuery,
  UpdateAddressInput,
  UpdateProfileInput,
} from './validation.js';

interface UserProfileJoinRow extends RowDataPacket {
  id: number;
  user_code: string;
  email: string;
  phone: string | null;
  role_code: AppRole;
  status: UserAccountStatus;
  full_name: string;
  avatar_url: string | null;
  gender: UserGender;
  date_of_birth: Date | string | null;
  created_at: Date;
  updated_at: Date;
}

interface UserAddressRow extends RowDataPacket {
  id: number;
  user_id: number;
  label: string | null;
  contact_name: string;
  contact_phone: string;
  province_name: string;
  district_name: string;
  ward_name: string;
  street_address: string;
  full_address: string;
  note: string | null;
  is_default: number;
  created_at: Date;
  updated_at: Date;
}

function formatDateOnly(value: Date | string | null): string | null {
  if (!value) return null;
  if (typeof value === 'string') {
    return value.slice(0, 10);
  }
  return value.toISOString().slice(0, 10);
}

function formatUserCode(userId: number): string {
  return `USR-${String(userId).padStart(6, '0')}`;
}

function defaultDisplayNameFromEmail(email: string): string {
  const local = email.split('@')[0]?.trim() || 'CleanHome User';
  return local.slice(0, 120);
}

function buildFullAddress(parts: {
  streetAddress: string;
  ward: string;
  district: string;
  province: string;
}): string {
  return `${parts.streetAddress}, ${parts.ward}, ${parts.district}, ${parts.province}`.slice(
    0,
    500,
  );
}

const SELECT_PROFILE_SQL = `
  SELECT u.id,
         u.user_code,
         u.email,
         u.phone,
         u.role_code,
         u.status,
         p.full_name,
         p.avatar_url,
         p.gender,
         DATE_FORMAT(p.date_of_birth, '%Y-%m-%d') AS date_of_birth,
         u.created_at,
         GREATEST(u.updated_at, p.updated_at) AS updated_at
  FROM users u
  INNER JOIN user_profiles p ON p.user_id = u.id
  WHERE u.id = ? AND u.deleted_at IS NULL
  LIMIT 1
`;

export class UserRepository {
  private readonly db: IsolatedMysqlDatabase;

  constructor(db: IsolatedMysqlDatabase) {
    this.db = db;
  }

  private mapProfileRow(row: UserProfileJoinRow): UserProfileDto {
    return {
      id: Number(row.id),
      userCode: String(row.user_code),
      email: String(row.email),
      phone: row.phone === null ? null : String(row.phone),
      role: row.role_code,
      status: row.status,
      fullName: String(row.full_name),
      avatarUrl: row.avatar_url === null ? null : String(row.avatar_url),
      gender: row.gender,
      dateOfBirth: formatDateOnly(row.date_of_birth),
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  public async listUsers(
    query: ListUsersQuery,
  ): Promise<{ items: UserProfileDto[]; meta: PaginationMeta }> {
    const conditions: string[] = ['u.deleted_at IS NULL'];
    const params: (string | number)[] = [];

    if (query.status) {
      conditions.push('u.status = ?');
      params.push(query.status);
    }
    if (query.search) {
      conditions.push('(p.full_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)');
      const like = `%${query.search}%`;
      params.push(like, like, like);
    }

    const whereSql = conditions.join(' AND ');
    const countRows = await this.db.queryRows<RowDataPacket[]>(
      `SELECT COUNT(*) AS total
       FROM users u
       INNER JOIN user_profiles p ON p.user_id = u.id
       WHERE ${whereSql}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);
    const offset = (query.page - 1) * query.limit;

    const rows = await this.db.queryRows<UserProfileJoinRow[]>(
      `SELECT u.id,
              u.user_code,
              u.email,
              u.phone,
              u.role_code,
              u.status,
              p.full_name,
              p.avatar_url,
              p.gender,
              DATE_FORMAT(p.date_of_birth, '%Y-%m-%d') AS date_of_birth,
              u.created_at,
              GREATEST(u.updated_at, p.updated_at) AS updated_at
       FROM users u
       INNER JOIN user_profiles p ON p.user_id = u.id
       WHERE ${whereSql}
       ORDER BY u.id DESC
       LIMIT ${Number(query.limit)} OFFSET ${Number(offset)}`,
      params,
    );

    return {
      items: rows.map((r) => this.mapProfileRow(r)),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  }

  private mapAddressRow(row: UserAddressRow): UserAddressDto {
    return {
      id: Number(row.id),
      userId: Number(row.user_id),
      recipientName: String(row.contact_name),
      phone: String(row.contact_phone),
      province: String(row.province_name),
      district: String(row.district_name),
      ward: String(row.ward_name),
      streetAddress: String(row.street_address),
      fullAddress: String(row.full_address),
      note: row.note === null ? null : String(row.note),
      isDefault: Number(row.is_default) === 1,
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  /**
   * Ensures the authenticated JWT user exists in `cleanhome_user` without ever
   * reading `cleanhome_auth`. Locks the user row when `lockForUpdate = true`.
   */
  private async ensureUserInTransaction(
    conn: PoolConnection,
    principal: AuthenticatedPrincipal,
    lockForUpdate = false,
  ): Promise<void> {
    const lockClause = lockForUpdate ? ' FOR UPDATE' : '';
    const [existingUsers] = await conn.execute<RowDataPacket[]>(
      `SELECT id, status, deleted_at FROM users WHERE id = ? LIMIT 1${lockClause}`,
      [principal.userId],
    );

    if (existingUsers.length === 0) {
      await conn.execute(
        `INSERT IGNORE INTO users (id, user_code, email, phone, role_code, status)
         VALUES (?, ?, ?, NULL, ?, 'ACTIVE')`,
        [principal.userId, formatUserCode(principal.userId), principal.email, principal.role],
      );
      if (lockForUpdate) {
        await conn.execute('SELECT id FROM users WHERE id = ? FOR UPDATE', [principal.userId]);
      }
    } else {
      const userRow = existingUsers[0];
      if (userRow.deleted_at !== null || userRow.status !== 'ACTIVE') {
        throw new AppHttpError(403, 'ACCOUNT_DISABLED', 'User account is not active.');
      }
    }

    await conn.execute(
      `INSERT IGNORE INTO user_profiles (user_id, full_name, gender, preferred_language)
       VALUES (?, ?, 'UNSPECIFIED', 'vi')`,
      [principal.userId, defaultDisplayNameFromEmail(principal.email)],
    );
  }

  public async getMyProfile(principal: AuthenticatedPrincipal): Promise<UserProfileDto> {
    return this.db.withTransaction(async (conn) => {
      await this.ensureUserInTransaction(conn, principal, false);
      const [rows] = await conn.execute<UserProfileJoinRow[]>(SELECT_PROFILE_SQL, [
        principal.userId,
      ]);
      if (rows.length === 0) {
        throw new AppHttpError(404, 'USER_NOT_FOUND', 'User profile not found.');
      }
      return this.mapProfileRow(rows[0]);
    });
  }

  public async getProfileById(targetUserId: number): Promise<UserProfileDto> {
    const rows = await this.db.queryRows<UserProfileJoinRow[]>(SELECT_PROFILE_SQL, [targetUserId]);
    if (rows.length === 0) {
      throw new AppHttpError(404, 'USER_NOT_FOUND', 'User profile not found.');
    }
    return this.mapProfileRow(rows[0]);
  }

  public async updateMyProfile(
    principal: AuthenticatedPrincipal,
    patch: UpdateProfileInput,
  ): Promise<UserProfileDto> {
    return this.db.withTransaction(async (conn) => {
      await this.ensureUserInTransaction(conn, principal, true);

      if (patch.phone !== undefined) {
        try {
          await conn.execute('UPDATE users SET phone = ? WHERE id = ?', [
            patch.phone,
            principal.userId,
          ]);
        } catch (err) {
          const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
          if (code === 'ER_DUP_ENTRY') {
            throw new AppHttpError(
              409,
              'PHONE_ALREADY_EXISTS',
              'This phone number is already used by another account.',
            );
          }
          throw err;
        }
      }

      const profileClauses: string[] = [];
      const profileValues: (string | number | null)[] = [];

      if (patch.fullName !== undefined) {
        profileClauses.push('full_name = ?');
        profileValues.push(patch.fullName);
      }
      if (patch.dateOfBirth !== undefined) {
        profileClauses.push('date_of_birth = ?');
        profileValues.push(patch.dateOfBirth);
      }
      if (patch.gender !== undefined) {
        profileClauses.push('gender = ?');
        profileValues.push(patch.gender);
      }
      if (patch.avatarUrl !== undefined) {
        profileClauses.push('avatar_url = ?');
        profileValues.push(patch.avatarUrl);
      }

      if (profileClauses.length > 0) {
        profileValues.push(principal.userId);
        await conn.execute(
          `UPDATE user_profiles SET ${profileClauses.join(', ')} WHERE user_id = ?`,
          profileValues,
        );
      }

      const [rows] = await conn.execute<UserProfileJoinRow[]>(SELECT_PROFILE_SQL, [
        principal.userId,
      ]);
      return this.mapProfileRow(rows[0]);
    });
  }

  public async listMyAddresses(principal: AuthenticatedPrincipal): Promise<UserAddressDto[]> {
    return this.db.withTransaction(async (conn) => {
      await this.ensureUserInTransaction(conn, principal, false);
      const [rows] = await conn.execute<UserAddressRow[]>(
        `SELECT id, user_id, label, contact_name, contact_phone,
                province_name, district_name, ward_name, street_address,
                full_address, note, is_default, created_at, updated_at
         FROM user_addresses
         WHERE user_id = ? AND deleted_at IS NULL
         ORDER BY is_default DESC, id DESC`,
        [principal.userId],
      );
      return rows.map((row) => this.mapAddressRow(row));
    });
  }

  public async createMyAddress(
    principal: AuthenticatedPrincipal,
    input: CreateAddressInput,
  ): Promise<UserAddressDto> {
    return this.db.withTransaction(async (conn) => {
      await this.ensureUserInTransaction(conn, principal, true);

      const [countRows] = await conn.execute<RowDataPacket[]>(
        'SELECT COUNT(*) AS active_count FROM user_addresses WHERE user_id = ? AND deleted_at IS NULL',
        [principal.userId],
      );
      const activeCount = Number(countRows[0]?.active_count ?? 0);
      const shouldSetDefault = input.isDefault || activeCount === 0;

      if (shouldSetDefault && activeCount > 0) {
        await conn.execute(
          `UPDATE user_addresses
           SET is_default = 0, is_default_service = 0, is_default_delivery = 0
           WHERE user_id = ? AND deleted_at IS NULL AND is_default = 1`,
          [principal.userId],
        );
      }

      const fullAddress = buildFullAddress({
        streetAddress: input.streetAddress,
        ward: input.ward,
        district: input.district,
        province: input.province,
      });

      const defaultFlag = shouldSetDefault ? 1 : 0;
      const [insertResult] = await conn.execute<ResultSetHeader>(
        `INSERT INTO user_addresses (
           user_id, label, address_usage, contact_name, contact_phone,
           province_name, district_name, ward_name, street_address, full_address,
           note, is_default, is_default_service, is_default_delivery
         )
         VALUES (?, ?, 'BOTH', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          principal.userId,
          input.label,
          input.recipientName,
          input.phone,
          input.province,
          input.district,
          input.ward,
          input.streetAddress,
          fullAddress,
          input.note,
          defaultFlag,
          defaultFlag,
          defaultFlag,
        ],
      );

      const [createdRows] = await conn.execute<UserAddressRow[]>(
        `SELECT id, user_id, label, contact_name, contact_phone,
                province_name, district_name, ward_name, street_address,
                full_address, note, is_default, created_at, updated_at
         FROM user_addresses
         WHERE id = ?
         LIMIT 1`,
        [insertResult.insertId],
      );
      return this.mapAddressRow(createdRows[0]);
    });
  }

  public async updateMyAddress(
    principal: AuthenticatedPrincipal,
    addressId: number,
    patch: UpdateAddressInput,
  ): Promise<UserAddressDto> {
    return this.db.withTransaction(async (conn) => {
      await this.ensureUserInTransaction(conn, principal, true);

      const [existingRows] = await conn.execute<UserAddressRow[]>(
        `SELECT id, user_id, label, contact_name, contact_phone,
                province_name, district_name, ward_name, street_address,
                full_address, note, is_default, created_at, updated_at
         FROM user_addresses
         WHERE id = ? AND user_id = ? AND deleted_at IS NULL
         FOR UPDATE`,
        [addressId, principal.userId],
      );

      if (existingRows.length === 0) {
        throw new AppHttpError(404, 'ADDRESS_NOT_FOUND', 'Address not found.');
      }
      const current = existingRows[0];

      const nextRecipient = patch.recipientName ?? String(current.contact_name);
      const nextPhone = patch.phone ?? String(current.contact_phone);
      const nextProvince = patch.province ?? String(current.province_name);
      const nextDistrict = patch.district ?? String(current.district_name);
      const nextWard = patch.ward ?? String(current.ward_name);
      const nextStreet = patch.streetAddress ?? String(current.street_address);
      const nextNote = patch.note !== undefined ? patch.note : current.note;
      const nextLabel = patch.label !== undefined ? patch.label : current.label;
      const nextFullAddress = buildFullAddress({
        streetAddress: nextStreet,
        ward: nextWard,
        district: nextDistrict,
        province: nextProvince,
      });

      let nextDefaultFlag = Number(current.is_default) === 1 ? 1 : 0;

      if (patch.isDefault === true) {
        await conn.execute(
          `UPDATE user_addresses
           SET is_default = 0, is_default_service = 0, is_default_delivery = 0
           WHERE user_id = ? AND id <> ? AND deleted_at IS NULL AND is_default = 1`,
          [principal.userId, addressId],
        );
        nextDefaultFlag = 1;
      } else if (patch.isDefault === false) {
        nextDefaultFlag = 0;
      }

      await conn.execute(
        `UPDATE user_addresses
         SET label = ?,
             contact_name = ?,
             contact_phone = ?,
             province_name = ?,
             district_name = ?,
             ward_name = ?,
             street_address = ?,
             full_address = ?,
             note = ?,
             is_default = ?,
             is_default_service = ?,
             is_default_delivery = ?
         WHERE id = ? AND user_id = ?`,
        [
          nextLabel,
          nextRecipient,
          nextPhone,
          nextProvince,
          nextDistrict,
          nextWard,
          nextStreet,
          nextFullAddress,
          nextNote,
          nextDefaultFlag,
          nextDefaultFlag,
          nextDefaultFlag,
          addressId,
          principal.userId,
        ],
      );

      const [updatedRows] = await conn.execute<UserAddressRow[]>(
        `SELECT id, user_id, label, contact_name, contact_phone,
                province_name, district_name, ward_name, street_address,
                full_address, note, is_default, created_at, updated_at
         FROM user_addresses
         WHERE id = ?
         LIMIT 1`,
        [addressId],
      );
      return this.mapAddressRow(updatedRows[0]);
    });
  }

  public async setMyDefaultAddress(
    principal: AuthenticatedPrincipal,
    addressId: number,
  ): Promise<UserAddressDto> {
    return this.db.withTransaction(async (conn) => {
      await this.ensureUserInTransaction(conn, principal, true);

      const [targetRows] = await conn.execute<RowDataPacket[]>(
        `SELECT id
         FROM user_addresses
         WHERE id = ? AND user_id = ? AND deleted_at IS NULL
         FOR UPDATE`,
        [addressId, principal.userId],
      );

      if (targetRows.length === 0) {
        throw new AppHttpError(404, 'ADDRESS_NOT_FOUND', 'Address not found.');
      }

      await conn.execute(
        `UPDATE user_addresses
         SET is_default = 0, is_default_service = 0, is_default_delivery = 0
         WHERE user_id = ? AND deleted_at IS NULL AND is_default = 1`,
        [principal.userId],
      );

      await conn.execute(
        `UPDATE user_addresses
         SET is_default = 1, is_default_service = 1, is_default_delivery = 1
         WHERE id = ? AND user_id = ?`,
        [addressId, principal.userId],
      );

      const [updatedRows] = await conn.execute<UserAddressRow[]>(
        `SELECT id, user_id, label, contact_name, contact_phone,
                province_name, district_name, ward_name, street_address,
                full_address, note, is_default, created_at, updated_at
         FROM user_addresses
         WHERE id = ?
         LIMIT 1`,
        [addressId],
      );
      return this.mapAddressRow(updatedRows[0]);
    });
  }

  public async deleteMyAddress(
    principal: AuthenticatedPrincipal,
    addressId: number,
  ): Promise<{ deleted: boolean; id: number }> {
    return this.db.withTransaction(async (conn) => {
      await this.ensureUserInTransaction(conn, principal, true);

      const [targetRows] = await conn.execute<RowDataPacket[]>(
        `SELECT id, is_default
         FROM user_addresses
         WHERE id = ? AND user_id = ? AND deleted_at IS NULL
         FOR UPDATE`,
        [addressId, principal.userId],
      );

      if (targetRows.length === 0) {
        throw new AppHttpError(404, 'ADDRESS_NOT_FOUND', 'Address not found.');
      }

      const wasDefault = Number(targetRows[0].is_default) === 1;

      await conn.execute(
        `UPDATE user_addresses
         SET deleted_at = UTC_TIMESTAMP(3),
             is_default = 0,
             is_default_service = 0,
             is_default_delivery = 0
         WHERE id = ? AND user_id = ?`,
        [addressId, principal.userId],
      );

      if (wasDefault) {
        const [remainingRows] = await conn.execute<RowDataPacket[]>(
          `SELECT id
           FROM user_addresses
           WHERE user_id = ? AND deleted_at IS NULL
           ORDER BY id DESC
           LIMIT 1
           FOR UPDATE`,
          [principal.userId],
        );
        if (remainingRows.length > 0) {
          await conn.execute(
            `UPDATE user_addresses
             SET is_default = 1, is_default_service = 1, is_default_delivery = 1
             WHERE id = ?`,
            [remainingRows[0].id],
          );
        }
      }

      return { deleted: true, id: addressId };
    });
  }
}
