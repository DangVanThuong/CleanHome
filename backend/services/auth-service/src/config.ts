import { readPortEnv, readStringEnv } from '@cleanhome/shared';

export interface AuthServiceConfig {
  port: number;
  jwtIssuer: string;
  jwtAudience: string;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  jwtAccessExpiresIn: string;
  jwtRefreshExpiresIn: string;
  jwtRefreshTtlMs: number;
  bcryptSaltRounds: number;
  passwordResetExpiresMinutes: number;
}

export function parseDurationToMs(duration: string, envName: string): number {
  const match = /^([1-9]\d*)(s|m|h|d)$/i.exec(duration.trim());
  if (!match) {
    throw new Error(
      `Invalid duration format for ${envName}: "${duration}" (expected e.g. 15m, 7d, 3600s).`,
    );
  }
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers: Record<string, number> = {
    s: 1_000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
  };
  return amount * multipliers[unit];
}

export function readAuthServiceConfig(): AuthServiceConfig {
  const jwtAccessSecret = readStringEnv('JWT_ACCESS_SECRET');
  const jwtRefreshSecret = readStringEnv('JWT_REFRESH_SECRET');

  if (jwtAccessSecret.length < 32 || jwtAccessSecret.startsWith('replace_with_')) {
    throw new Error('JWT_ACCESS_SECRET must be configured in .env with at least 32 characters.');
  }
  if (jwtRefreshSecret.length < 32 || jwtRefreshSecret.startsWith('replace_with_')) {
    throw new Error('JWT_REFRESH_SECRET must be configured in .env with at least 32 characters.');
  }

  const jwtAccessExpiresIn = readStringEnv('JWT_ACCESS_EXPIRES_IN', '15m');
  const jwtRefreshExpiresIn = readStringEnv('JWT_REFRESH_EXPIRES_IN', '7d');
  // Validate both durations upfront
  parseDurationToMs(jwtAccessExpiresIn, 'JWT_ACCESS_EXPIRES_IN');
  const jwtRefreshTtlMs = parseDurationToMs(jwtRefreshExpiresIn, 'JWT_REFRESH_EXPIRES_IN');

  const rawRounds = Number(process.env.BCRYPT_SALT_ROUNDS || 10);
  if (!Number.isInteger(rawRounds) || rawRounds < 10 || rawRounds > 14) {
    throw new Error('BCRYPT_SALT_ROUNDS must be an integer between 10 and 14.');
  }

  const rawResetMinutes = Number(process.env.PASSWORD_RESET_EXPIRES_MINUTES || 15);
  if (!Number.isInteger(rawResetMinutes) || rawResetMinutes < 1 || rawResetMinutes > 120) {
    throw new Error('PASSWORD_RESET_EXPIRES_MINUTES must be an integer between 1 and 120.');
  }

  return {
    port: readPortEnv('AUTH_SERVICE_PORT', 4001),
    jwtIssuer: readStringEnv('JWT_ISSUER', 'cleanhome-auth-service'),
    jwtAudience: readStringEnv('JWT_AUDIENCE', 'cleanhome-platform'),
    jwtAccessSecret,
    jwtRefreshSecret,
    jwtAccessExpiresIn,
    jwtRefreshExpiresIn,
    jwtRefreshTtlMs,
    bcryptSaltRounds: rawRounds,
    passwordResetExpiresMinutes: rawResetMinutes,
  };
}
