import { Router, type NextFunction, type Request, type Response } from 'express';
import { AppHttpError, type JwtAuthConfig, requireJwtAuth, requireRoles } from '@cleanhome/shared';

export interface InventoryGatewayProxyOptions {
  inventoryServiceUrl: string;
  jwtConfig?: JwtAuthConfig;
}

export function createInventoryGatewayRouter(options: InventoryGatewayProxyOptions): Router {
  const router = Router();
  const baseUrl = options.inventoryServiceUrl.replace(/\/+$/, '');
  const authenticate = requireJwtAuth(options.jwtConfig);

  const forwardToInventoryService = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const targetUrl = `${baseUrl}/api/v1/inventory${req.url}`;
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
          'Inventory service is temporarily unavailable.',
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
          'Received an invalid response from inventory service.',
        );
      }

      res.status(upstreamResponse.status).json(parsed);
    } catch (err) {
      next(err);
    }
  };

  // Block public/client access to internal inventory endpoints at the Gateway boundary
  router.use('/internal', (_req, _res, next) => {
    next(
      new AppHttpError(
        403,
        'FORBIDDEN_INTERNAL_ENDPOINT',
        'Internal inventory endpoints are not accessible from public clients.',
      ),
    );
  });

  // All public-facing inventory management endpoints require ADMIN role
  router.use(authenticate, requireRoles('ADMIN'));

  router.get('/', forwardToInventoryService);
  router.get('/low-stock', forwardToInventoryService);
  router.post('/stock-in', forwardToInventoryService);
  router.post('/stock-out', forwardToInventoryService);
  router.post('/adjustments', forwardToInventoryService);
  router.patch('/:sku/minimum-stock', forwardToInventoryService);
  router.get('/:sku/history', forwardToInventoryService);
  router.get('/:sku', forwardToInventoryService);

  return router;
}
