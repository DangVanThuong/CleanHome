import type { AppRole, AuthUserDto } from '@cleanhome/contracts';
import {
  AppHttpError,
  type IsolatedMysqlDatabase,
  type ResultSetHeader,
  type RowDataPacket,
} from '@cleanhome/shared';

export interface UserCredentialRecord {
  userId: number;
  email: string;
  phone: string | null;
  passwordHash: string;
  passwordAlgo: string;
  roleId: number;
  roleCode: AppRole;
  accountStatus: 'ACTIVE' | 'LOCKED' | 'SUSPENDED' | 'PENDING_VERIFICATION';
  createdAt: Date;
}

interface CredentialJoinRow extends RowDataPacket {
  user_id: number;
  email: string;
  phone: string | null;
  password_hash: string;
  password_algo: string;
  role_id: number;
  role_code: AppRole;
  account_status: 'ACTIVE' | 'LOCKED' | 'SUSPENDED' | 'PENDING_VERIFICATION';
  created_at: Date;
}

interface RefreshTokenRow extends RowDataPacket {
  id: number;
  user_id: number;
  token_hash: string;
  session_family_id: string;
  expires_at: Date;
  revoked_at: Date | null;
  revoked_reason: string | null;
  replaced_by_token_id: number | null;
}

interface PasswordResetTokenRow extends RowDataPacket {
  id: number;
  user_id: number;
  token_hash: string;
  expires_at: Date;
  used_at: Date | null;
}

export type RotateRefreshOutcome =
  | { status: 'ROTATED'; user: UserCredentialRecord }
  | { status: 'NOT_FOUND' }
  | { status: 'REUSE_DETECTED' }
  | { status: 'REVOKED' }
  | { status: 'EXPIRED' }
  | { status: 'ACCOUNT_INACTIVE' };

export class AuthRepository {
  private readonly db: IsolatedMysqlDatabase;

  constructor(db: IsolatedMysqlDatabase) {
    this.db = db;
  }

  private mapCredentialRow(row: CredentialJoinRow): UserCredentialRecord {
    return {
      userId: Number(row.user_id),
      email: String(row.email),
      phone: row.phone === null ? null : String(row.phone),
      passwordHash: String(row.password_hash),
      passwordAlgo: String(row.password_algo),
      roleId: Number(row.role_id),
      roleCode: row.role_code,
      accountStatus: row.account_status,
      createdAt: new Date(row.created_at),
    };
  }

  public toPublicUserDto(record: UserCredentialRecord): AuthUserDto {
    return {
      id: record.userId,
      email: record.email,
      phone: record.phone,
      role: record.roleCode,
      status: record.accountStatus,
      createdAt: record.createdAt.toISOString(),
    };
  }

  public async findCredentialByEmail(email: string): Promise<UserCredentialRecord | null> {
    const rows = await this.db.queryRows<CredentialJoinRow[]>(
      `SELECT uc.user_id, uc.email, uc.phone, uc.password_hash, uc.password_algo,
              uc.role_id, r.code AS role_code, uc.account_status, uc.created_at
       FROM user_credentials uc
       INNER JOIN roles r ON r.id = uc.role_id
       WHERE uc.email = ? AND uc.deleted_at IS NULL
       LIMIT 1`,
      [email],
    );
    return rows.length > 0 ? this.mapCredentialRow(rows[0]) : null;
  }

  public async findCredentialById(userId: number): Promise<UserCredentialRecord | null> {
    const rows = await this.db.queryRows<CredentialJoinRow[]>(
      `SELECT uc.user_id, uc.email, uc.phone, uc.password_hash, uc.password_algo,
              uc.role_id, r.code AS role_code, uc.account_status, uc.created_at
       FROM user_credentials uc
       INNER JOIN roles r ON r.id = uc.role_id
       WHERE uc.user_id = ? AND uc.deleted_at IS NULL
       LIMIT 1`,
      [userId],
    );
    return rows.length > 0 ? this.mapCredentialRow(rows[0]) : null;
  }

  /**
   * Registers a new CUSTOMER account strictly pinned to `roles.code = 'CUSTOMER'`.
   */
  public async createCustomerCredential(params: {
    email: string;
    phone: string | null;
    passwordHash: string;
  }): Promise<UserCredentialRecord> {
    return this.db.withTransaction(async (conn) => {
      const [roleRows] = await conn.execute<RowDataPacket[]>(
        'SELECT id FROM roles WHERE code = ? LIMIT 1',
        ['CUSTOMER'],
      );
      if (roleRows.length === 0) {
        throw new AppHttpError(
          500,
          'AUTH_ROLES_NOT_SEEDED',
          'System role configuration is unavailable.',
        );
      }
      const customerRoleId = Number(roleRows[0].id);

      let insertResult: ResultSetHeader;
      try {
        const [result] = await conn.execute<ResultSetHeader>(
          `INSERT INTO user_credentials (
             email, phone, password_hash, password_algo, role_id, account_status, email_verified_at
           )
           VALUES (?, ?, ?, 'bcrypt', ?, 'ACTIVE', UTC_TIMESTAMP(3))`,
          [params.email, params.phone, params.passwordHash, customerRoleId],
        );
        insertResult = result;
      } catch (err) {
        const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
        const msg = err instanceof Error ? err.message : '';
        if (code === 'ER_DUP_ENTRY') {
          if (msg.includes('uq_auth_credentials_phone')) {
            throw new AppHttpError(
              409,
              'PHONE_ALREADY_EXISTS',
              'This phone number is already registered.',
            );
          }
          throw new AppHttpError(
            409,
            'EMAIL_ALREADY_EXISTS',
            'This email address is already registered.',
          );
        }
        throw err;
      }

      const [createdRows] = await conn.execute<CredentialJoinRow[]>(
        `SELECT uc.user_id, uc.email, uc.phone, uc.password_hash, uc.password_algo,
                uc.role_id, r.code AS role_code, uc.account_status, uc.created_at
         FROM user_credentials uc
         INNER JOIN roles r ON r.id = uc.role_id
         WHERE uc.user_id = ?
         LIMIT 1`,
        [insertResult.insertId],
      );
      return this.mapCredentialRow(createdRows[0]);
    });
  }

  public async recordLoginAttempt(params: {
    identifierHash: string;
    userId: number | null;
    ipAddress: string;
    isSuccessful: boolean;
    failureReason: string | null;
    userAgent: string | null;
  }): Promise<void> {
    await this.db.executeMutation(
      `INSERT INTO login_attempts (
         identifier_hash, user_id, ip_address, is_successful, failure_reason, user_agent
       )
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        params.identifierHash,
        params.userId,
        params.ipAddress.slice(0, 45),
        params.isSuccessful ? 1 : 0,
        params.failureReason,
        params.userAgent ? params.userAgent.slice(0, 255) : null,
      ],
    );
  }

  public async saveNewLoginSession(params: {
    userId: number;
    tokenHash: string;
    sessionFamilyId: string;
    userAgent: string | null;
    ipAddress: string | null;
    expiresAt: Date;
  }): Promise<void> {
    await this.db.withTransaction(async (conn) => {
      await conn.execute(
        `INSERT INTO refresh_tokens (
           user_id, token_hash, session_family_id, user_agent, ip_address, expires_at
         )
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          params.userId,
          params.tokenHash,
          params.sessionFamilyId,
          params.userAgent ? params.userAgent.slice(0, 255) : null,
          params.ipAddress ? params.ipAddress.slice(0, 45) : null,
          params.expiresAt,
        ],
      );

      await conn.execute(
        'UPDATE user_credentials SET last_login_at = UTC_TIMESTAMP(3) WHERE user_id = ?',
        [params.userId],
      );
    });
  }

  /**
   * Rotates a refresh token atomically.
   * If an already-rotated refresh token is replayed, immediately revokes ALL tokens
   * belonging to that `session_family_id` and commits the revocation.
   */
  public async rotateRefreshToken(params: {
    incomingTokenHash: string;
    expectedUserId: number;
    expectedSessionFamilyId: string;
    buildReplacementHash: (user: UserCredentialRecord) => {
      newTokenHash: string;
      expiresAt: Date;
    };
    userAgent: string | null;
    ipAddress: string | null;
  }): Promise<RotateRefreshOutcome> {
    return this.db.withTransaction(async (conn) => {
      const [tokenRows] = await conn.execute<RefreshTokenRow[]>(
        `SELECT id, user_id, token_hash, session_family_id, expires_at,
                revoked_at, revoked_reason, replaced_by_token_id
         FROM refresh_tokens
         WHERE token_hash = ?
         FOR UPDATE`,
        [params.incomingTokenHash],
      );

      if (tokenRows.length === 0) {
        return { status: 'NOT_FOUND' };
      }

      const tokenRow = tokenRows[0];
      if (
        Number(tokenRow.user_id) !== params.expectedUserId ||
        String(tokenRow.session_family_id) !== params.expectedSessionFamilyId
      ) {
        return { status: 'NOT_FOUND' };
      }

      // Reuse detection: token was already rotated -> revoke the entire session family!
      if (tokenRow.revoked_at !== null) {
        if (
          tokenRow.replaced_by_token_id !== null ||
          tokenRow.revoked_reason === 'ROTATED' ||
          tokenRow.revoked_reason === 'REUSE_DETECTED'
        ) {
          await conn.execute(
            `UPDATE refresh_tokens
             SET revoked_at = UTC_TIMESTAMP(3), revoked_reason = 'REUSE_DETECTED'
             WHERE session_family_id = ? AND revoked_at IS NULL`,
            [tokenRow.session_family_id],
          );
          return { status: 'REUSE_DETECTED' };
        }
        return { status: 'REVOKED' };
      }

      if (new Date(tokenRow.expires_at).getTime() <= Date.now()) {
        await conn.execute(
          `UPDATE refresh_tokens
           SET revoked_at = UTC_TIMESTAMP(3), revoked_reason = 'EXPIRED'
           WHERE id = ? AND revoked_at IS NULL`,
          [tokenRow.id],
        );
        return { status: 'EXPIRED' };
      }

      const [userRows] = await conn.execute<CredentialJoinRow[]>(
        `SELECT uc.user_id, uc.email, uc.phone, uc.password_hash, uc.password_algo,
                uc.role_id, r.code AS role_code, uc.account_status, uc.created_at
         FROM user_credentials uc
         INNER JOIN roles r ON r.id = uc.role_id
         WHERE uc.user_id = ? AND uc.deleted_at IS NULL
         LIMIT 1`,
        [tokenRow.user_id],
      );

      if (userRows.length === 0 || userRows[0].account_status !== 'ACTIVE') {
        await conn.execute(
          `UPDATE refresh_tokens
           SET revoked_at = UTC_TIMESTAMP(3), revoked_reason = 'ACCOUNT_INACTIVE'
           WHERE session_family_id = ? AND revoked_at IS NULL`,
          [tokenRow.session_family_id],
        );
        return { status: 'ACCOUNT_INACTIVE' };
      }

      const user = this.mapCredentialRow(userRows[0]);
      const { newTokenHash, expiresAt } = params.buildReplacementHash(user);

      const [insertHeader] = await conn.execute<ResultSetHeader>(
        `INSERT INTO refresh_tokens (
           user_id, token_hash, session_family_id, user_agent, ip_address, expires_at
         )
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          user.userId,
          newTokenHash,
          tokenRow.session_family_id,
          params.userAgent ? params.userAgent.slice(0, 255) : null,
          params.ipAddress ? params.ipAddress.slice(0, 45) : null,
          expiresAt,
        ],
      );

      await conn.execute(
        `UPDATE refresh_tokens
         SET revoked_at = UTC_TIMESTAMP(3),
             revoked_reason = 'ROTATED',
             replaced_by_token_id = ?
         WHERE id = ?`,
        [insertHeader.insertId, tokenRow.id],
      );

      return { status: 'ROTATED', user };
    });
  }

  public async revokeSessionByRefreshTokenHash(
    userId: number,
    tokenHash: string,
  ): Promise<boolean> {
    return this.db.withTransaction(async (conn) => {
      const [rows] = await conn.execute<RefreshTokenRow[]>(
        `SELECT id, user_id, session_family_id, revoked_at
         FROM refresh_tokens
         WHERE token_hash = ?
         FOR UPDATE`,
        [tokenHash],
      );

      if (rows.length === 0 || Number(rows[0].user_id) !== userId) {
        return false;
      }

      await conn.execute(
        `UPDATE refresh_tokens
         SET revoked_at = UTC_TIMESTAMP(3), revoked_reason = 'LOGOUT'
         WHERE session_family_id = ? AND user_id = ? AND revoked_at IS NULL`,
        [rows[0].session_family_id, userId],
      );
      return true;
    });
  }

  public async revokeAllUserRefreshTokens(userId: number, reason: string): Promise<number> {
    const result = await this.db.executeMutation(
      `UPDATE refresh_tokens
       SET revoked_at = UTC_TIMESTAMP(3), revoked_reason = ?
       WHERE user_id = ? AND revoked_at IS NULL`,
      [reason, userId],
    );
    return result.affectedRows;
  }

  public async updatePasswordAndRevokeSessions(params: {
    userId: number;
    newPasswordHash: string;
    revokeReason: string;
  }): Promise<void> {
    await this.db.withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE user_credentials
         SET password_hash = ?,
             password_algo = 'bcrypt',
             password_changed_at = UTC_TIMESTAMP(3)
         WHERE user_id = ? AND deleted_at IS NULL`,
        [params.newPasswordHash, params.userId],
      );

      await conn.execute(
        `UPDATE refresh_tokens
         SET revoked_at = UTC_TIMESTAMP(3), revoked_reason = ?
         WHERE user_id = ? AND revoked_at IS NULL`,
        [params.revokeReason, params.userId],
      );
    });
  }

  public async createPasswordResetToken(params: {
    userId: number;
    tokenHash: string;
    expiresAt: Date;
    requestedIp: string | null;
  }): Promise<void> {
    await this.db.withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE password_reset_tokens
         SET used_at = UTC_TIMESTAMP(3)
         WHERE user_id = ? AND used_at IS NULL`,
        [params.userId],
      );

      await conn.execute(
        `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, requested_ip)
         VALUES (?, ?, ?, ?)`,
        [
          params.userId,
          params.tokenHash,
          params.expiresAt,
          params.requestedIp ? params.requestedIp.slice(0, 45) : null,
        ],
      );
    });
  }

  public async consumeResetTokenAndUpdatePassword(params: {
    tokenHash: string;
    newPasswordHash: string;
  }): Promise<void> {
    await this.db.withTransaction(async (conn) => {
      const [rows] = await conn.execute<PasswordResetTokenRow[]>(
        `SELECT id, user_id, token_hash, expires_at, used_at
         FROM password_reset_tokens
         WHERE token_hash = ?
         FOR UPDATE`,
        [params.tokenHash],
      );

      if (rows.length === 0) {
        throw new AppHttpError(
          400,
          'INVALID_RESET_TOKEN',
          'Password reset token is invalid or has expired.',
        );
      }

      const resetRow = rows[0];
      if (resetRow.used_at !== null || new Date(resetRow.expires_at).getTime() <= Date.now()) {
        throw new AppHttpError(
          400,
          'INVALID_RESET_TOKEN',
          'Password reset token is invalid or has expired.',
        );
      }

      const [userRows] = await conn.execute<RowDataPacket[]>(
        `SELECT user_id, account_status
         FROM user_credentials
         WHERE user_id = ? AND deleted_at IS NULL
         FOR UPDATE`,
        [resetRow.user_id],
      );

      if (userRows.length === 0 || userRows[0].account_status !== 'ACTIVE') {
        throw new AppHttpError(403, 'ACCOUNT_DISABLED', 'Account is not active.');
      }

      await conn.execute(
        'UPDATE password_reset_tokens SET used_at = UTC_TIMESTAMP(3) WHERE id = ?',
        [resetRow.id],
      );

      await conn.execute(
        `UPDATE user_credentials
         SET password_hash = ?,
             password_algo = 'bcrypt',
             password_changed_at = UTC_TIMESTAMP(3)
         WHERE user_id = ?`,
        [params.newPasswordHash, resetRow.user_id],
      );

      await conn.execute(
        `UPDATE refresh_tokens
         SET revoked_at = UTC_TIMESTAMP(3), revoked_reason = 'PASSWORD_RESET'
         WHERE user_id = ? AND revoked_at IS NULL`,
        [resetRow.user_id],
      );
    });
  }
}
