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

export interface ProductGatewayProxyOptions {
  productServiceUrl: string;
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

export function createProductGatewayRouter(options: ProductGatewayProxyOptions): Router {
  const router = Router();
  const baseUrl = options.productServiceUrl.replace(/\/+$/, '');
  const optionalAuth = optionalJwtAuth(options.jwtConfig);
  const adminOnly: RequestHandler[] = [requireJwtAuth(options.jwtConfig), requireRoles('ADMIN')];

  const forwardToProductService = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const targetUrl = `${baseUrl}/api/v1/products${req.url}`;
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
          'Product service is temporarily unavailable.',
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
          'Received an invalid response from product service.',
        );
      }

      res.status(upstreamResponse.status).json(parsed);
    } catch (err) {
      next(err);
    }
  };

  // Categories (MUST come before `/:id`)
  router.get('/categories', optionalAuth, forwardToProductService);
  router.get('/categories/:id', optionalAuth, forwardToProductService);
  router.post('/categories', ...adminOnly, forwardToProductService);
  router.patch('/categories/:id', ...adminOnly, forwardToProductService);
  router.delete('/categories/:id', ...adminOnly, forwardToProductService);

  // Variant routes (MUST come before `/:id`)
  router.patch('/variants/:id', ...adminOnly, forwardToProductService);
  router.delete('/variants/:id', ...adminOnly, forwardToProductService);

  // Products
  router.get('/', optionalAuth, forwardToProductService);
  router.post('/', ...adminOnly, forwardToProductService);
  router.post('/:id/variants', ...adminOnly, forwardToProductService);
  router.get('/:id', optionalAuth, forwardToProductService);
  router.patch('/:id', ...adminOnly, forwardToProductService);
  router.delete('/:id', ...adminOnly, forwardToProductService);

  return router;
}
