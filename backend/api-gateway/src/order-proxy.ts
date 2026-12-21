import { Router, type NextFunction, type Request, type Response } from 'express';
import { AppHttpError, type JwtAuthConfig, requireJwtAuth, requireRoles } from '@cleanhome/shared';

export interface OrderGatewayProxyOptions {
  orderServiceUrl: string;
  jwtConfig?: JwtAuthConfig;
}

export function createOrderGatewayRouter(options: OrderGatewayProxyOptions): Router {
  const router = Router();
  const baseUrl = options.orderServiceUrl.replace(/\/+$/, '');
  const authenticate = requireJwtAuth(options.jwtConfig);

  const forwardToOrderService = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const targetUrl = `${baseUrl}/api/v1/orders${req.url}`;
      const correlationId =
        typeof res.locals.correlationId === 'string' ? res.locals.correlationId : undefined;
      const authorization = req.header('authorization');
      const idempotencyKey = req.header('idempotency-key');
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
      if (idempotencyKey) {
        headers['Idempotency-Key'] = idempotencyKey;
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
          'Order service is temporarily unavailable.',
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
          'Received an invalid response from order service.',
        );
      }

      res.status(upstreamResponse.status).json(parsed);
    } catch (err) {
      next(err);
    }
  };

  router.use(authenticate);

  // CUSTOMER Service Orders
  router.post('/services', requireRoles('CUSTOMER'), forwardToOrderService);
  router.get('/services', requireRoles('CUSTOMER'), forwardToOrderService);
  router.get('/services/:id', requireRoles('CUSTOMER'), forwardToOrderService);
  router.patch('/services/:id/cancel', requireRoles('CUSTOMER'), forwardToOrderService);

  // CUSTOMER Product Orders
  router.post('/products', requireRoles('CUSTOMER'), forwardToOrderService);
  router.get('/products', requireRoles('CUSTOMER'), forwardToOrderService);
  router.get('/products/:id', requireRoles('CUSTOMER'), forwardToOrderService);
  router.patch('/products/:id/cancel', requireRoles('CUSTOMER'), forwardToOrderService);

  // ADMIN Orders Management
  router.get('/admin/analytics', requireRoles('ADMIN'), forwardToOrderService);
  router.get('/admin/services', requireRoles('ADMIN'), forwardToOrderService);
  router.get('/admin/products', requireRoles('ADMIN'), forwardToOrderService);
  router.patch('/admin/services/:id/status', requireRoles('ADMIN'), forwardToOrderService);
  router.patch('/admin/products/:id/status', requireRoles('ADMIN'), forwardToOrderService);

  // STAFF Assigned Service Orders ONLY
  router.get('/staff/services', requireRoles('STAFF'), forwardToOrderService);

  return router;
}
