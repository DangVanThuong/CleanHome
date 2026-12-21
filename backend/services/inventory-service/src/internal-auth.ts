import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { AppHttpError, readStringEnv } from '@cleanhome/shared';

export interface InternalServiceAuthConfig {
  secret: string;
  issuer: string;
  audience: string;
}

function resolveInternalServiceSecret(): string {
  const internalSecret = process.env.INTERNAL_SERVICE_SECRET?.trim() ?? '';
  const isProd = (process.env.NODE_ENV ?? 'development') === 'production';
  if (isProd) {
    if (internalSecret.length < 32 || internalSecret.startsWith('replace_with_')) {
      throw new Error(
        'INTERNAL_SERVICE_SECRET must be configured with at least 32 characters in production.',
      );
    }
    const jwtAccessSecret = readStringEnv('JWT_ACCESS_SECRET');
    if (internalSecret === jwtAccessSecret) {
      throw new Error(
        'INTERNAL_SERVICE_SECRET must be distinct from JWT_ACCESS_SECRET in production.',
      );
    }
    return internalSecret;
  }
  return internalSecret.length >= 32 ? internalSecret : readStringEnv('JWT_ACCESS_SECRET');
}

export function readInternalServiceAuthConfig(): InternalServiceAuthConfig {
  const secret = resolveInternalServiceSecret();
  return {
    secret,
    issuer: 'cleanhome-internal-service',
    audience: 'cleanhome-inventory-internal',
  };
}

export function signInternalServiceToken(
  callerService: string,
  config?: InternalServiceAuthConfig,
): string {
  const resolved = config ?? readInternalServiceAuthConfig();
  return jwt.sign(
    {
      service: callerService,
      typ: 'internal_service',
    },
    resolved.secret,
    {
      algorithm: 'HS256',
      issuer: resolved.issuer,
      audience: resolved.audience,
      subject: callerService,
      jwtid: randomUUID(),
      expiresIn: '2m',
    },
  );
}

/**
 * Protects `/api/v1/inventory/internal/*` so ONLY authenticated internal microservices
 * (never end-user CUSTOMER/STAFF/ADMIN JWTs) can invoke reservation/commit/release APIs.
 */
export function requireInternalServiceAuth(config?: InternalServiceAuthConfig): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const resolved = config ?? readInternalServiceAuthConfig();
      const rawHeader = req.header('x-internal-service-token') || req.header('authorization');
      if (!rawHeader || rawHeader.trim().length === 0) {
        throw new AppHttpError(
          401,
          'INTERNAL_AUTH_REQUIRED',
          'Internal service authentication token is required.',
        );
      }

      const token = rawHeader.startsWith('Bearer ')
        ? rawHeader.slice('Bearer '.length).trim()
        : rawHeader.trim();

      let decoded: string | JwtPayload;
      try {
        decoded = jwt.verify(token, resolved.secret, {
          algorithms: ['HS256'],
          issuer: resolved.issuer,
          audience: resolved.audience,
        });
      } catch {
        throw new AppHttpError(
          403,
          'FORBIDDEN_INTERNAL_ENDPOINT',
          'Invalid or unauthorized internal service token.',
        );
      }

      if (
        typeof decoded !== 'object' ||
        decoded === null ||
        (decoded as Record<string, unknown>).typ !== 'internal_service'
      ) {
        throw new AppHttpError(
          403,
          'FORBIDDEN_INTERNAL_ENDPOINT',
          'End-user tokens cannot access internal inventory endpoints.',
        );
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
