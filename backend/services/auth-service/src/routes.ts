import { Router, type NextFunction, type Request, type Response } from 'express';
import type { ApiSuccessEnvelope } from '@cleanhome/contracts';
import { AppHttpError, requireJwtAuth } from '@cleanhome/shared';
import type { AuthServiceConfig } from './config.js';
import type { AuthService, RequestClientContext } from './service.js';
import {
  validateChangePasswordInput,
  validateForgotPasswordInput,
  validateLoginInput,
  validateRefreshTokenInput,
  validateRegisterInput,
  validateResetPasswordInput,
} from './validation.js';

function readClientContext(req: Request): RequestClientContext {
  const forwarded = req.header('x-forwarded-for');
  const forwardedIp = forwarded ? forwarded.split(',')[0]?.trim() : '';
  const ipAddress = forwardedIp || req.ip || req.socket.remoteAddress || '127.0.0.1';
  const userAgent = req.header('user-agent') ?? null;
  return { ipAddress, userAgent };
}

function sendData<T>(res: Response, statusCode: number, data: T): void {
  const body: ApiSuccessEnvelope<T> = { data };
  res.status(statusCode).json(body);
}

export function createAuthRouter(service: AuthService, config: AuthServiceConfig): Router {
  const router = Router();
  const authenticate = requireJwtAuth({
    accessSecret: config.jwtAccessSecret,
    issuer: config.jwtIssuer,
    audience: config.jwtAudience,
  });

  router.post('/register', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = validateRegisterInput(req.body);
      const result = await service.register(input);
      sendData(res, 201, result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = validateLoginInput(req.body);
      const result = await service.login(input, readClientContext(req));
      sendData(res, 200, result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/refresh', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { refreshToken } = validateRefreshTokenInput(req.body);
      const result = await service.refresh(refreshToken, readClientContext(req));
      sendData(res, 200, result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', authenticate, async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.authUser) {
        throw new AppHttpError(401, 'AUTH_TOKEN_REQUIRED', 'Authentication is required.');
      }
      const { refreshToken } = validateRefreshTokenInput(req.body);
      const result = await service.logout(req.authUser.userId, refreshToken);
      sendData(res, 200, result);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/logout-all',
    authenticate,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppHttpError(401, 'AUTH_TOKEN_REQUIRED', 'Authentication is required.');
        }
        const result = await service.logoutAll(req.authUser.userId);
        sendData(res, 200, result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/change-password',
    authenticate,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppHttpError(401, 'AUTH_TOKEN_REQUIRED', 'Authentication is required.');
        }
        const input = validateChangePasswordInput(req.body);
        const result = await service.changePassword(req.authUser.userId, input);
        sendData(res, 200, result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post('/forgot-password', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email } = validateForgotPasswordInput(req.body);
      const result = await service.forgotPassword(email, readClientContext(req));
      sendData(res, 200, result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/reset-password', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = validateResetPasswordInput(req.body);
      const result = await service.resetPassword(input);
      sendData(res, 200, result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
