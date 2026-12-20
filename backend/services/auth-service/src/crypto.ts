import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken';
import type { AppRole } from '@cleanhome/contracts';
import { AppHttpError } from '@cleanhome/shared';
import type { AuthServiceConfig } from './config.js';

const DUMMY_BCRYPT_HASH = bcrypt.hashSync('CleanHomeDummyTimingGuard!2026', 10);

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function generateOpaqueResetToken(): string {
  return randomBytes(32).toString('hex');
}

export async function hashPasswordBcrypt(
  plainPassword: string,
  saltRounds: number,
): Promise<string> {
  return bcrypt.hash(plainPassword, saltRounds);
}

export async function verifyPasswordHash(
  plainPassword: string,
  storedHash: string | null,
  passwordAlgo: string | null,
): Promise<boolean> {
  if (!storedHash) {
    await bcrypt.compare(plainPassword, DUMMY_BCRYPT_HASH);
    return false;
  }

  if (passwordAlgo === 'bcrypt' || storedHash.startsWith('$2')) {
    return bcrypt.compare(plainPassword, storedHash);
  }

  // Backward-compatible verification for Task 02 scrypt-seeded rows if present
  if (passwordAlgo === 'scrypt' && storedHash.startsWith('scrypt$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    const derived = scryptSync(plainPassword, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    return derived.length === expected.length && timingSafeEqual(derived, expected);
  }

  return false;
}

export interface RefreshTokenClaims {
  userId: number;
  role: AppRole;
  sessionFamilyId: string;
  tokenId: string;
}

export function signAccessToken(
  user: { userId: number; email: string; role: AppRole },
  config: AuthServiceConfig,
): string {
  const options: SignOptions = {
    algorithm: 'HS256',
    issuer: config.jwtIssuer,
    audience: config.jwtAudience,
    subject: String(user.userId),
    jwtid: randomUUID(),
    expiresIn: config.jwtAccessExpiresIn as SignOptions['expiresIn'],
  };

  return jwt.sign(
    {
      email: user.email,
      role: user.role,
      typ: 'access',
    },
    config.jwtAccessSecret,
    options,
  );
}

export function signRefreshToken(
  user: { userId: number; role: AppRole; sessionFamilyId: string },
  config: AuthServiceConfig,
): string {
  const options: SignOptions = {
    algorithm: 'HS256',
    issuer: config.jwtIssuer,
    audience: config.jwtAudience,
    subject: String(user.userId),
    jwtid: randomUUID(),
    expiresIn: config.jwtRefreshExpiresIn as SignOptions['expiresIn'],
  };

  return jwt.sign(
    {
      role: user.role,
      sid: user.sessionFamilyId,
      typ: 'refresh',
    },
    config.jwtRefreshSecret,
    options,
  );
}

export function verifyRefreshTokenJwt(
  token: string,
  config: AuthServiceConfig,
): RefreshTokenClaims {
  let decoded: string | JwtPayload;
  try {
    decoded = jwt.verify(token, config.jwtRefreshSecret, {
      algorithms: ['HS256'],
      issuer: config.jwtIssuer,
      audience: config.jwtAudience,
    });
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw new AppHttpError(401, 'REFRESH_TOKEN_EXPIRED', 'Refresh token has expired.');
    }
    throw new AppHttpError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid.');
  }

  if (typeof decoded !== 'object' || decoded === null) {
    throw new AppHttpError(401, 'INVALID_REFRESH_TOKEN', 'Invalid refresh token payload.');
  }

  const sub = decoded.sub;
  const jti = decoded.jti;
  const payload = decoded as Record<string, unknown>;
  const typ = payload.typ;
  const sid = payload.sid;
  const role = payload.role;

  if (
    typ !== 'refresh' ||
    typeof sub !== 'string' ||
    !/^[1-9]\d*$/.test(sub) ||
    typeof jti !== 'string' ||
    jti.length === 0 ||
    typeof sid !== 'string' ||
    sid.length === 0 ||
    (role !== 'CUSTOMER' && role !== 'STAFF' && role !== 'ADMIN')
  ) {
    throw new AppHttpError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token claims are invalid.');
  }

  return {
    userId: Number(sub),
    role,
    sessionFamilyId: sid,
    tokenId: jti,
  };
}
