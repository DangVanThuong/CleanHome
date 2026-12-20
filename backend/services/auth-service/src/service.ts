import { randomUUID } from 'node:crypto';
import type { AuthTokensDto, AuthUserDto } from '@cleanhome/contracts';
import { AppHttpError } from '@cleanhome/shared';
import type { AuthServiceConfig } from './config.js';
import {
  generateOpaqueResetToken,
  hashPasswordBcrypt,
  sha256Hex,
  signAccessToken,
  signRefreshToken,
  verifyPasswordHash,
  verifyRefreshTokenJwt,
} from './crypto.js';
import type { AuthRepository } from './repository.js';
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from './validation.js';

export interface RequestClientContext {
  ipAddress: string;
  userAgent: string | null;
}

export interface PasswordResetIssuedEvent {
  userId: number;
  email: string;
  resetToken: string;
  expiresAt: Date;
}

export type PasswordResetDispatchHook = (event: PasswordResetIssuedEvent) => void | Promise<void>;

export class AuthService {
  private readonly repository: AuthRepository;
  private readonly config: AuthServiceConfig;
  private readonly onPasswordResetIssued?: PasswordResetDispatchHook;

  constructor(
    repository: AuthRepository,
    config: AuthServiceConfig,
    options: { onPasswordResetIssued?: PasswordResetDispatchHook } = {},
  ) {
    this.repository = repository;
    this.config = config;
    this.onPasswordResetIssued = options.onPasswordResetIssued;
  }

  public async register(input: RegisterInput): Promise<{ user: AuthUserDto }> {
    const passwordHash = await hashPasswordBcrypt(input.password, this.config.bcryptSaltRounds);
    const created = await this.repository.createCustomerCredential({
      email: input.email,
      phone: input.phone,
      passwordHash,
    });
    return {
      user: this.repository.toPublicUserDto(created),
    };
  }

  public async login(input: LoginInput, context: RequestClientContext): Promise<AuthTokensDto> {
    const identifierHash = sha256Hex(input.email);
    const credential = await this.repository.findCredentialByEmail(input.email);

    const passwordMatched = await verifyPasswordHash(
      input.password,
      credential?.passwordHash ?? null,
      credential?.passwordAlgo ?? null,
    );

    if (!credential || !passwordMatched) {
      await this.repository.recordLoginAttempt({
        identifierHash,
        userId: credential?.userId ?? null,
        ipAddress: context.ipAddress,
        isSuccessful: false,
        failureReason: 'INVALID_CREDENTIALS',
        userAgent: context.userAgent,
      });
      throw new AppHttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    if (credential.accountStatus !== 'ACTIVE') {
      await this.repository.recordLoginAttempt({
        identifierHash,
        userId: credential.userId,
        ipAddress: context.ipAddress,
        isSuccessful: false,
        failureReason: `ACCOUNT_${credential.accountStatus}`,
        userAgent: context.userAgent,
      });
      throw new AppHttpError(
        403,
        'ACCOUNT_DISABLED',
        'Account is not active. Please contact administrator.',
      );
    }

    const sessionFamilyId = randomUUID();
    const accessToken = signAccessToken(
      {
        userId: credential.userId,
        email: credential.email,
        role: credential.roleCode,
      },
      this.config,
    );
    const refreshToken = signRefreshToken(
      {
        userId: credential.userId,
        role: credential.roleCode,
        sessionFamilyId,
      },
      this.config,
    );

    const expiresAt = new Date(Date.now() + this.config.jwtRefreshTtlMs);
    await this.repository.saveNewLoginSession({
      userId: credential.userId,
      tokenHash: sha256Hex(refreshToken),
      sessionFamilyId,
      userAgent: context.userAgent,
      ipAddress: context.ipAddress,
      expiresAt,
    });

    await this.repository.recordLoginAttempt({
      identifierHash,
      userId: credential.userId,
      ipAddress: context.ipAddress,
      isSuccessful: true,
      failureReason: null,
      userAgent: context.userAgent,
    });

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: this.config.jwtAccessExpiresIn,
      user: this.repository.toPublicUserDto(credential),
    };
  }

  public async refresh(
    rawRefreshToken: string,
    context: RequestClientContext,
  ): Promise<AuthTokensDto> {
    const claims = verifyRefreshTokenJwt(rawRefreshToken, this.config);
    const incomingTokenHash = sha256Hex(rawRefreshToken);

    let issuedAccessToken = '';
    let issuedRefreshToken = '';

    const outcome = await this.repository.rotateRefreshToken({
      incomingTokenHash,
      expectedUserId: claims.userId,
      expectedSessionFamilyId: claims.sessionFamilyId,
      userAgent: context.userAgent,
      ipAddress: context.ipAddress,
      buildReplacementHash: (user) => {
        issuedAccessToken = signAccessToken(
          {
            userId: user.userId,
            email: user.email,
            role: user.roleCode,
          },
          this.config,
        );
        issuedRefreshToken = signRefreshToken(
          {
            userId: user.userId,
            role: user.roleCode,
            sessionFamilyId: claims.sessionFamilyId,
          },
          this.config,
        );
        return {
          newTokenHash: sha256Hex(issuedRefreshToken),
          expiresAt: new Date(Date.now() + this.config.jwtRefreshTtlMs),
        };
      },
    });

    if (outcome.status === 'REUSE_DETECTED') {
      throw new AppHttpError(
        401,
        'REFRESH_TOKEN_REUSED',
        'Refresh token reuse detected. The associated login session has been revoked.',
      );
    }
    if (outcome.status === 'REVOKED' || outcome.status === 'NOT_FOUND') {
      throw new AppHttpError(
        401,
        'REFRESH_TOKEN_REVOKED',
        'Refresh token is invalid or has already been revoked.',
      );
    }
    if (outcome.status === 'EXPIRED') {
      throw new AppHttpError(401, 'REFRESH_TOKEN_EXPIRED', 'Refresh token has expired.');
    }
    if (outcome.status === 'ACCOUNT_INACTIVE') {
      throw new AppHttpError(403, 'ACCOUNT_DISABLED', 'Account is no longer active.');
    }

    return {
      accessToken: issuedAccessToken,
      refreshToken: issuedRefreshToken,
      tokenType: 'Bearer',
      expiresIn: this.config.jwtAccessExpiresIn,
      user: this.repository.toPublicUserDto(outcome.user),
    };
  }

  public async logout(userId: number, rawRefreshToken: string): Promise<{ loggedOut: boolean }> {
    const claims = verifyRefreshTokenJwt(rawRefreshToken, this.config);
    if (claims.userId !== userId) {
      throw new AppHttpError(
        403,
        'REFRESH_TOKEN_OWNER_MISMATCH',
        'Refresh token does not belong to the authenticated user.',
      );
    }
    const revoked = await this.repository.revokeSessionByRefreshTokenHash(
      userId,
      sha256Hex(rawRefreshToken),
    );
    if (!revoked) {
      throw new AppHttpError(
        401,
        'REFRESH_TOKEN_REVOKED',
        'Refresh token is invalid or already revoked.',
      );
    }
    return { loggedOut: true };
  }

  public async logoutAll(userId: number): Promise<{ loggedOutAll: boolean; revokedCount: number }> {
    const revokedCount = await this.repository.revokeAllUserRefreshTokens(userId, 'LOGOUT_ALL');
    return {
      loggedOutAll: true,
      revokedCount,
    };
  }

  public async changePassword(
    userId: number,
    input: ChangePasswordInput,
  ): Promise<{ passwordChanged: boolean }> {
    const credential = await this.repository.findCredentialById(userId);
    if (!credential || credential.accountStatus !== 'ACTIVE') {
      throw new AppHttpError(403, 'ACCOUNT_DISABLED', 'Account is not active.');
    }

    const matches = await verifyPasswordHash(
      input.currentPassword,
      credential.passwordHash,
      credential.passwordAlgo,
    );
    if (!matches) {
      throw new AppHttpError(401, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect.');
    }

    const newPasswordHash = await hashPasswordBcrypt(
      input.newPassword,
      this.config.bcryptSaltRounds,
    );
    await this.repository.updatePasswordAndRevokeSessions({
      userId,
      newPasswordHash,
      revokeReason: 'PASSWORD_CHANGED',
    });

    return { passwordChanged: true };
  }

  public async forgotPassword(
    email: string,
    context: RequestClientContext,
  ): Promise<{ message: string }> {
    const genericResponse = {
      message:
        'If an active account exists for this email, password reset instructions have been processed.',
    };

    const credential = await this.repository.findCredentialByEmail(email);
    if (!credential || credential.accountStatus !== 'ACTIVE') {
      return genericResponse;
    }

    const rawResetToken = generateOpaqueResetToken();
    const tokenHash = sha256Hex(rawResetToken);
    const expiresAt = new Date(Date.now() + this.config.passwordResetExpiresMinutes * 60_000);

    await this.repository.createPasswordResetToken({
      userId: credential.userId,
      tokenHash,
      expiresAt,
      requestedIp: context.ipAddress,
    });

    if (this.onPasswordResetIssued) {
      await this.onPasswordResetIssued({
        userId: credential.userId,
        email: credential.email,
        resetToken: rawResetToken,
        expiresAt,
      });
    }

    return genericResponse;
  }

  public async resetPassword(input: ResetPasswordInput): Promise<{ passwordReset: boolean }> {
    const tokenHash = sha256Hex(input.token);
    const newPasswordHash = await hashPasswordBcrypt(
      input.newPassword,
      this.config.bcryptSaltRounds,
    );

    await this.repository.consumeResetTokenAndUpdatePassword({
      tokenHash,
      newPasswordHash,
    });

    return { passwordReset: true };
  }
}
