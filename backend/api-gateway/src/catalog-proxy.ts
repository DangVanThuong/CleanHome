import {
  Router,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from 'express';
import {
  AppHttpError,
  type JwtAuthConfig,
  extractBearerToken,
  requireJwtAuth,
  requireRoles,
  verifyAccessToken,
} from '@cleanhome/shared';

export interface CatalogGatewayProxyOptions {
  catalogServiceUrl: string;
  jwtConfig?: JwtAuthConfig;
}

function optionalJwtAuth(jwtConfig?: JwtAuthConfig): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const header = req.header('authorization');
    if (!header || header.trim().length === 0) {
      next();
      return;
    }
    try {
      const token = extractBearerToken(req);
      req.authUser = verifyAccessToken(token, jwtConfig);
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function createCatalogGatewayRouter(options: CatalogGatewayProxyOptions): Router {
  const router = Router();
  const baseUrl = options.catalogServiceUrl.replace(/\/+$/, '');
  const optionalAuth = optionalJwtAuth(options.jwtConfig);
  const adminOnly: RequestHandler[] = [requireJwtAuth(options.jwtConfig), requireRoles('ADMIN')];

  const forwardToCatalogService = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const targetUrl = `${baseUrl}/api/v1/catalog${req.url}`;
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
          'Catalog service is temporarily unavailable.',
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
          'Received an invalid response from catalog service.',
        );
      }

      res.status(upstreamResponse.status).json(parsed);
    } catch (err) {
      next(err);
    }
  };

  // Public read endpoints (JWT optional; ADMIN token unlocks inactive items & price history)
  router.get('/categories', optionalAuth, forwardToCatalogService);
  router.get('/categories/:id', optionalAuth, forwardToCatalogService);
  router.get('/services', optionalAuth, forwardToCatalogService);
  router.get('/services/:id', optionalAuth, forwardToCatalogService);

  // ADMIN-only write endpoints (verified at API Gateway before forwarding)
  router.post('/categories', ...adminOnly, forwardToCatalogService);
  router.patch('/categories/:id', ...adminOnly, forwardToCatalogService);
  router.delete('/categories/:id', ...adminOnly, forwardToCatalogService);

  router.post('/services', ...adminOnly, forwardToCatalogService);
  router.patch('/services/:id', ...adminOnly, forwardToCatalogService);
  router.delete('/services/:id', ...adminOnly, forwardToCatalogService);

  router.post('/services/:id/packages', ...adminOnly, forwardToCatalogService);
  router.patch('/packages/:id', ...adminOnly, forwardToCatalogService);

  router.post('/services/:id/options', ...adminOnly, forwardToCatalogService);
  router.patch('/options/:id', ...adminOnly, forwardToCatalogService);

  return router;
}
