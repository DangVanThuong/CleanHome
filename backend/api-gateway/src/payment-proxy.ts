import { Router, type NextFunction, type Request, type Response } from 'express';
import { AppHttpError, type JwtAuthConfig, requireJwtAuth, requireRoles } from '@cleanhome/shared';

export interface PaymentGatewayProxyOptions {
  paymentServiceUrl: string;
  jwtConfig?: JwtAuthConfig;
}

export function createPaymentGatewayRouter(options: PaymentGatewayProxyOptions): Router {
  const router = Router();
  const baseUrl = options.paymentServiceUrl.replace(/\/+$/, '');
  const authenticate = requireJwtAuth(options.jwtConfig);

  const forwardToPaymentService = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const targetUrl = `${baseUrl}/api/v1/payments${req.url}`;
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
      if (correlationId) headers['X-Correlation-Id'] = correlationId;
      if (authorization) headers.Authorization = authorization;
      if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
      if (userAgent) headers['User-Agent'] = userAgent;
      if (clientIp) headers['X-Forwarded-For'] = clientIp;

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
          'Payment service is temporarily unavailable.',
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
          'Received an invalid response from payment service.',
        );
      }

      res.status(upstreamResponse.status).json(parsed);
    } catch (err) {
      next(err);
    }
  };

  // Block public access to internal endpoints
  router.use('/internal', (_req, _res, next) => {
    next(
      new AppHttpError(
        403,
        'FORBIDDEN_INTERNAL_ENDPOINT',
        'Internal payment endpoints are not accessible from public clients.',
      ),
    );
  });

  // Public VNPay callbacks (verified by HMAC-SHA512 signature, NO JWT required)
  router.get('/vnpay/return', forwardToPaymentService);
  router.get('/vnpay/ipn', forwardToPaymentService);

  // ADMIN endpoints
  router.get('/admin', authenticate, requireRoles('ADMIN'), forwardToPaymentService);
  router.get('/admin/analytics', authenticate, requireRoles('ADMIN'), forwardToPaymentService);
  router.get('/admin/:id', authenticate, requireRoles('ADMIN'), forwardToPaymentService);
  router.patch(
    '/admin/:id/confirm-cash',
    authenticate,
    requireRoles('ADMIN', 'STAFF'),
    forwardToPaymentService,
  );
  router.patch(
    '/admin/:id/confirm-transfer',
    authenticate,
    requireRoles('ADMIN'),
    forwardToPaymentService,
  );
  router.patch(
    '/admin/:id/reject-transfer',
    authenticate,
    requireRoles('ADMIN'),
    forwardToPaymentService,
  );
  router.post('/admin/:id/refunds', authenticate, requireRoles('ADMIN'), forwardToPaymentService);

  // CUSTOMER endpoints
  router.post('/', authenticate, requireRoles('CUSTOMER'), forwardToPaymentService);
  router.get('/order/:orderId', authenticate, requireRoles('CUSTOMER'), forwardToPaymentService);
  router.get('/:id', authenticate, requireRoles('CUSTOMER'), forwardToPaymentService);
  router.post('/:id/cancel', authenticate, requireRoles('CUSTOMER'), forwardToPaymentService);

  return router;
}
