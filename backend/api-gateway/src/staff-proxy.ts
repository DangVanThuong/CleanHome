import { Router, type NextFunction, type Request, type Response } from 'express';
import { AppHttpError, type JwtAuthConfig, requireJwtAuth, requireRoles } from '@cleanhome/shared';

export interface StaffGatewayProxyOptions {
  staffServiceUrl: string;
  jwtConfig?: JwtAuthConfig;
}

export function createStaffGatewayRouter(options: StaffGatewayProxyOptions): Router {
  const router = Router();
  const baseUrl = options.staffServiceUrl.replace(/\/+$/, '');
  const authenticate = requireJwtAuth(options.jwtConfig);

  const forwardToStaffService = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const targetUrl = `${baseUrl}/api/v1/staff${req.url}`;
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
          'Staff service is temporarily unavailable.',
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
          'Received an invalid response from staff service.',
        );
      }

      res.status(upstreamResponse.status).json(parsed);
    } catch (err) {
      next(err);
    }
  };

  router.use(authenticate, requireRoles('ADMIN', 'STAFF'));

  // STAFF self-service (`/me/*` before `/:id`)
  router.get('/me', requireRoles('STAFF'), forwardToStaffService);
  router.patch('/me', requireRoles('STAFF'), forwardToStaffService);
  router.get('/me/schedule', requireRoles('STAFF'), forwardToStaffService);
  router.put('/me/schedule', requireRoles('STAFF'), forwardToStaffService);
  router.post('/me/leave-requests', requireRoles('STAFF'), forwardToStaffService);
  router.get('/me/leave-requests', requireRoles('STAFF'), forwardToStaffService);
  router.get('/me/assignments', requireRoles('STAFF'), forwardToStaffService);
  router.get('/me/jobs', requireRoles('STAFF'), forwardToStaffService);
  router.get('/me/jobs/:id', requireRoles('STAFF'), forwardToStaffService);
  router.patch('/me/jobs/:id/status', requireRoles('STAFF'), forwardToStaffService);
  router.post('/me/jobs/:id/notes', requireRoles('STAFF'), forwardToStaffService);

  // Skills
  router.get('/skills', requireRoles('ADMIN', 'STAFF'), forwardToStaffService);
  router.post('/skills', requireRoles('ADMIN'), forwardToStaffService);
  router.patch('/skills/:id', requireRoles('ADMIN'), forwardToStaffService);
  router.delete('/skills/:id', requireRoles('ADMIN'), forwardToStaffService);

  // Leave reviews & Assignments (ADMIN)
  router.patch('/leave-requests/:id/review', requireRoles('ADMIN'), forwardToStaffService);
  router.get('/assignments', requireRoles('ADMIN'), forwardToStaffService);
  router.post('/assignments', requireRoles('ADMIN'), forwardToStaffService);
  router.patch('/assignments/:id', requireRoles('ADMIN'), forwardToStaffService);
  router.delete('/assignments/:id', requireRoles('ADMIN'), forwardToStaffService);

  // ADMIN Staff management
  router.get('/', requireRoles('ADMIN'), forwardToStaffService);
  router.post('/', requireRoles('ADMIN'), forwardToStaffService);
  router.get('/:id', requireRoles('ADMIN'), forwardToStaffService);
  router.patch('/:id', requireRoles('ADMIN'), forwardToStaffService);
  router.patch('/:id/status', requireRoles('ADMIN'), forwardToStaffService);
  router.put('/:id/skills', requireRoles('ADMIN'), forwardToStaffService);
  router.get('/:id/schedule', requireRoles('ADMIN'), forwardToStaffService);

  return router;
}
