import { Router, type NextFunction, type Request, type Response } from 'express';
import { AppHttpError, type JwtAuthConfig, requireJwtAuth } from '@cleanhome/shared';

export interface AuthGatewayProxyOptions {
  authServiceUrl: string;
  jwtConfig?: JwtAuthConfig;
}

export function createAuthGatewayRouter(options: AuthGatewayProxyOptions): Router {
  const router = Router();
  const baseUrl = options.authServiceUrl.replace(/\/+$/, '');
  const authenticate = requireJwtAuth(options.jwtConfig);

  const forwardToAuthService = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const targetUrl = `${baseUrl}/api/v1/auth${req.path}`;
      const correlationId =
        typeof res.locals.correlationId === 'string' ? res.locals.correlationId : undefined;
      const authorization = req.header('authorization');
      const userAgent = req.header('user-agent');
      const clientIp = req.header('x-forwarded-for') || req.ip || req.socket.remoteAddress;

      const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      };
      if (correlationId) {
        headers['X-Correlation-Id'] = correlationId;
      }
      if (authorization) {
        headers.Authorization = authorization;
      }
      if (userAgent) {
        headers['User-Agent'] = userAgent;
      }
      if (clientIp) {
        headers['X-Forwarded-For'] = clientIp;
      }

      let upstreamResponse: globalThis.Response;
      try {
        upstreamResponse = await fetch(targetUrl, {
          method: req.method,
          headers,
          redirect: 'error',
          signal: AbortSignal.timeout(8000),
          ...(req.method !== 'GET' && req.method !== 'HEAD'
            ? { body: JSON.stringify(req.body ?? {}) }
            : {}),
        });
      } catch {
        throw new AppHttpError(
          503,
          'UPSTREAM_UNAVAILABLE',
          'Authentication service is temporarily unavailable.',
        );
      }

      const rawText = await upstreamResponse.text();
      let parsed: unknown;
      try {
        parsed = rawText ? JSON.parse(rawText) : {};
      } catch {
        throw new AppHttpError(
          502,
          'INVALID_UPSTREAM_RESPONSE',
          'Received an invalid response from authentication service.',
        );
      }

      res.status(upstreamResponse.status).json(parsed);
    } catch (err) {
      next(err);
    }
  };

  // Public authentication endpoints
  router.post('/register', forwardToAuthService);
  router.post('/login', forwardToAuthService);
  router.post('/refresh', forwardToAuthService);
  router.post('/forgot-password', forwardToAuthService);
  router.post('/reset-password', forwardToAuthService);

  // JWT-protected authentication endpoints (verified at Gateway before forwarding)
  router.post('/logout', authenticate, forwardToAuthService);
  router.post('/logout-all', authenticate, forwardToAuthService);
  router.post('/change-password', authenticate, forwardToAuthService);

  return router;
}
