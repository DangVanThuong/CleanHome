import { Router, type NextFunction, type Request, type Response } from 'express';
import { AppHttpError, type JwtAuthConfig, requireJwtAuth, requireRoles } from '@cleanhome/shared';

export interface UserGatewayProxyOptions {
  userServiceUrl: string;
  jwtConfig?: JwtAuthConfig;
}

export function createUserGatewayRouter(options: UserGatewayProxyOptions): Router {
  const router = Router();
  const baseUrl = options.userServiceUrl.replace(/\/+$/, '');
  const authenticate = requireJwtAuth(options.jwtConfig);

  const forwardToUserService = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const targetUrl = `${baseUrl}/api/v1/users${req.path}`;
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

      const includeBody = req.method === 'POST' || req.method === 'PATCH' || req.method === 'PUT';

      let upstreamResponse: globalThis.Response;
      try {
        upstreamResponse = await fetch(targetUrl, {
          method: req.method,
          headers,
          redirect: 'error',
          signal: AbortSignal.timeout(8000),
          ...(includeBody ? { body: JSON.stringify(req.body ?? {}) } : {}),
        });
      } catch {
        throw new AppHttpError(
          503,
          'UPSTREAM_UNAVAILABLE',
          'User service is temporarily unavailable.',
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
          'Received an invalid response from user service.',
        );
      }

      res.status(upstreamResponse.status).json(parsed);
    } catch (err) {
      next(err);
    }
  };

  // All User Service endpoints require JWT verification at API Gateway
  router.use(authenticate);

  // Own profile & address management (`/me*` registered before `/:id`)
  router.get('/me', forwardToUserService);
  router.patch('/me', forwardToUserService);
  router.get('/me/addresses', forwardToUserService);
  router.post('/me/addresses', forwardToUserService);
  router.patch('/me/addresses/:id', forwardToUserService);
  router.delete('/me/addresses/:id', forwardToUserService);
  router.patch('/me/addresses/:id/default', forwardToUserService);

  // ADMIN-only user lookup by ID
  router.get('/:id', requireRoles('ADMIN'), forwardToUserService);

  return router;
}
