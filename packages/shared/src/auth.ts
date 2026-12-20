import type { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import type { AppRole, AuthenticatedPrincipal } from '@cleanhome/contracts';
import { readStringEnv } from './env.js';
import { AppHttpError } from './http.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      authUser?: AuthenticatedPrincipal;
    }
  }
}

const VALID_ROLES: ReadonlySet<string> = new Set<AppRole>(['CUSTOMER', 'STAFF', 'ADMIN']);

export interface JwtAuthConfig {
  accessSecret: string;
  issuer: string;
  audience: string;
}

export function readJwtAuthConfig(): JwtAuthConfig {
  const accessSecret = readStringEnv('JWT_ACCESS_SECRET');
  if (accessSecret.length < 32 || accessSecret.startsWith('replace_with_')) {
    throw new Error('JWT_ACCESS_SECRET must be configured in .env with at least 32 characters.');
  }
  return {
    accessSecret,
    issuer: readStringEnv('JWT_ISSUER', 'cleanhome-auth-service'),
    audience: readStringEnv('JWT_AUDIENCE', 'cleanhome-platform'),
  };
}

export function extractBearerToken(req: Request): string {
  const header = req.header('authorization');
  if (!header || header.trim().length === 0) {
    throw new AppHttpError(
      401,
      'AUTH_TOKEN_REQUIRED',
      'Authentication token is required (Authorization: Bearer <token>).',
    );
  }
  const match = /^Bearer\s+([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i.exec(header.trim());
  if (!match) {
    throw new AppHttpError(401, 'INVALID_AUTH_HEADER', 'Malformed Bearer authorization header.');
  }
  return match[1];
}

export function verifyAccessToken(token: string, config?: JwtAuthConfig): AuthenticatedPrincipal {
  const resolved = config ?? readJwtAuthConfig();
  let decoded: string | JwtPayload;

  try {
    decoded = jwt.verify(token, resolved.accessSecret, {
      algorithms: ['HS256'],
      issuer: resolved.issuer,
      audience: resolved.audience,
    });
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw new AppHttpError(401, 'ACCESS_TOKEN_EXPIRED', 'Access token has expired.');
    }
    throw new AppHttpError(401, 'INVALID_ACCESS_TOKEN', 'Access token is invalid.');
  }

  if (typeof decoded !== 'object' || decoded === null) {
    throw new AppHttpError(401, 'INVALID_ACCESS_TOKEN', 'Invalid token payload.');
  }

  const sub = decoded.sub;
  const email = (decoded as Record<string, unknown>).email;
  const role = (decoded as Record<string, unknown>).role;
  const typ = (decoded as Record<string, unknown>).typ;
  const jti = decoded.jti;

  if (
    typ !== 'access' ||
    typeof sub !== 'string' ||
    !/^[1-9]\d*$/.test(sub) ||
    typeof email !== 'string' ||
    email.length === 0 ||
    typeof role !== 'string' ||
    !VALID_ROLES.has(role) ||
    typeof jti !== 'string' ||
    jti.length === 0
  ) {
    throw new AppHttpError(401, 'INVALID_ACCESS_TOKEN', 'Access token claims are invalid.');
  }

  const userId = Number(sub);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    throw new AppHttpError(401, 'INVALID_ACCESS_TOKEN', 'Invalid subject identifier in token.');
  }

  return {
    userId,
    email,
    role: role as AppRole,
    tokenId: jti,
  };
}

/**
 * Reusable Express middleware to verify JWT Access Tokens across API Gateway and Microservices.
 */
export function requireJwtAuth(config?: JwtAuthConfig): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const token = extractBearerToken(req);
      req.authUser = verifyAccessToken(token, config);
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Reusable Role-Based Access Control (RBAC) middleware supporting CUSTOMER, STAFF, ADMIN.
 */
export function requireRoles(...allowedRoles: AppRole[]): RequestHandler {
  const allowedSet = new Set<AppRole>(allowedRoles);
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      next(new AppHttpError(401, 'AUTH_TOKEN_REQUIRED', 'Authentication is required.'));
      return;
    }
    if (!allowedSet.has(req.authUser.role)) {
      next(
        new AppHttpError(
          403,
          'FORBIDDEN_ROLE',
          'You do not have permission to perform this action.',
        ),
      );
      return;
    }
    next();
  };
}
