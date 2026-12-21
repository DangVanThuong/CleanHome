import { Router, type NextFunction, type Request, type Response } from 'express';
import jwt from 'jsonwebtoken';
import type { ApiSuccessEnvelope, AuthenticatedPrincipal } from '@cleanhome/contracts';
import {
  AppHttpError,
  type JwtAuthConfig,
  readStringEnv,
  requireJwtAuth,
  requireRoles,
} from '@cleanhome/shared';
import type { OrderService } from './service.js';
import {
  parsePositiveId,
  validateCancelOrderInput,
  validateCreateProductOrderInput,
  validateCreateServiceOrderInput,
  validateIdempotencyKey,
  validateListProductOrdersQuery,
  validateListServiceOrdersQuery,
  validateUpdateProductOrderStatusInput,
  validateUpdateServiceOrderStatusInput,
} from './validation.js';

function getPrincipal(req: Request): AuthenticatedPrincipal {
  if (!req.authUser) {
    throw new AppHttpError(401, 'AUTH_TOKEN_REQUIRED', 'Authentication is required.');
  }
  return req.authUser;
}

function sendData<T>(
  res: Response,
  statusCode: number,
  data: T,
  meta?: Record<string, unknown>,
): void {
  const body: ApiSuccessEnvelope<T> = meta ? { data, meta } : { data };
  res.status(statusCode).json(body);
}

export function createOrderRouter(service: OrderService, jwtConfig?: JwtAuthConfig): Router {
  const router = Router();

  // Internal service-to-service payment status sync (before user JWT middleware)
  router.patch(
    '/internal/:orderType/:id/payment-status',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const rawToken = req.header('x-internal-service-token') || '';
        const internalSecret = process.env.INTERNAL_SERVICE_SECRET?.trim() ?? '';
        const isProd = (process.env.NODE_ENV ?? 'development') === 'production';
        let secret: string;
        if (isProd) {
          if (internalSecret.length < 32 || internalSecret.startsWith('replace_with_')) {
            throw new Error(
              'INTERNAL_SERVICE_SECRET must be configured with at least 32 characters in production.',
            );
          }
          const jwtAccessSecret = readStringEnv('JWT_ACCESS_SECRET');
          if (internalSecret === jwtAccessSecret) {
            throw new Error(
              'INTERNAL_SERVICE_SECRET must be distinct from JWT_ACCESS_SECRET in production.',
            );
          }
          secret = internalSecret;
        } else {
          secret =
            internalSecret.length >= 32 ? internalSecret : readStringEnv('JWT_ACCESS_SECRET');
        }
        let decoded: unknown;
        try {
          decoded = jwt.verify(rawToken, secret, {
            algorithms: ['HS256'],
            issuer: 'cleanhome-internal-service',
            audience: 'cleanhome-order-internal',
          });
        } catch {
          throw new AppHttpError(403, 'FORBIDDEN_INTERNAL_ENDPOINT', 'Invalid internal token.');
        }
        if (
          typeof decoded !== 'object' ||
          decoded === null ||
          (decoded as Record<string, unknown>).typ !== 'internal_service'
        ) {
          throw new AppHttpError(403, 'FORBIDDEN_INTERNAL_ENDPOINT', 'Invalid internal token.');
        }
        const orderType = req.params.orderType;
        if (orderType !== 'SERVICE_ORDER' && orderType !== 'PRODUCT_ORDER') {
          throw new AppHttpError(400, 'VALIDATION_ERROR', 'Invalid orderType.');
        }
        const orderId = parsePositiveId(req.params.id, 'id');
        const paymentStatus = req.body?.paymentStatus;
        if (!['UNPAID', 'PENDING', 'PAID', 'FAILED', 'CANCELLED'].includes(paymentStatus)) {
          throw new AppHttpError(400, 'VALIDATION_ERROR', 'Invalid paymentStatus.');
        }
        await service.syncOrderPaymentStatus(orderType, orderId, paymentStatus);
        sendData(res, 200, { updated: true });
      } catch (err) {
        next(err);
      }
    },
  );

  // All Order Service endpoints require a valid JWT Access Token
  router.use(requireJwtAuth(jwtConfig));

  // ---------------------------------------------------------------------------
  // CUSTOMER: Service Orders (`/api/v1/orders/services`)
  // ---------------------------------------------------------------------------

  router.post(
    '/services',
    requireRoles('CUSTOMER'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const principal = getPrincipal(req);
        const idempotencyKey = validateIdempotencyKey(req.header('idempotency-key'));
        const input = validateCreateServiceOrderInput(req.body);
        const authHeader = req.header('authorization') ?? '';
        const { order, created } = await service.createServiceOrder(
          principal,
          authHeader,
          idempotencyKey,
          input,
        );
        sendData(res, created ? 201 : 200, order, { idempotentReplay: !created });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/services',
    requireRoles('CUSTOMER'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const query = validateListServiceOrdersQuery(req.query as Record<string, unknown>);
        const { items, meta } = await service.listMyServiceOrders(getPrincipal(req), query);
        sendData(res, 200, items, meta as unknown as Record<string, unknown>);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/services/:id',
    requireRoles('CUSTOMER'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const orderId = parsePositiveId(req.params.id, 'id');
        const order = await service.getMyServiceOrder(getPrincipal(req), orderId);
        sendData(res, 200, order);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/services/:id/cancel',
    requireRoles('CUSTOMER'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const orderId = parsePositiveId(req.params.id, 'id');
        const { reason } = validateCancelOrderInput(req.body);
        const order = await service.cancelMyServiceOrder(getPrincipal(req), orderId, reason);
        sendData(res, 200, order);
      } catch (err) {
        next(err);
      }
    },
  );

  // ---------------------------------------------------------------------------
  // CUSTOMER: Product Orders (`/api/v1/orders/products`)
  // ---------------------------------------------------------------------------

  router.post(
    '/products',
    requireRoles('CUSTOMER'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const principal = getPrincipal(req);
        const idempotencyKey = validateIdempotencyKey(req.header('idempotency-key'));
        const input = validateCreateProductOrderInput(req.body);
        const authHeader = req.header('authorization') ?? '';
        const { order, created } = await service.createProductOrder(
          principal,
          authHeader,
          idempotencyKey,
          input,
        );
        sendData(res, created ? 201 : 200, order, { idempotentReplay: !created });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/products',
    requireRoles('CUSTOMER'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const query = validateListProductOrdersQuery(req.query as Record<string, unknown>);
        const { items, meta } = await service.listMyProductOrders(getPrincipal(req), query);
        sendData(res, 200, items, meta as unknown as Record<string, unknown>);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/products/:id',
    requireRoles('CUSTOMER'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const orderId = parsePositiveId(req.params.id, 'id');
        const order = await service.getMyProductOrder(getPrincipal(req), orderId);
        sendData(res, 200, order);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/products/:id/cancel',
    requireRoles('CUSTOMER'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const orderId = parsePositiveId(req.params.id, 'id');
        const { reason } = validateCancelOrderInput(req.body);
        const order = await service.cancelMyProductOrder(getPrincipal(req), orderId, reason);
        sendData(res, 200, order);
      } catch (err) {
        next(err);
      }
    },
  );

  // ---------------------------------------------------------------------------
  // ADMIN: Manage Service & Product Orders (`/api/v1/orders/admin/*`)
  // ---------------------------------------------------------------------------

  router.get(
    '/admin/analytics',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const rawRange = typeof req.query.range === 'string' ? req.query.range.trim() : '30d';
        const range = (['today', '7d', '30d', 'month', 'year'] as const).includes(
          rawRange as 'today' | '7d' | '30d' | 'month' | 'year',
        )
          ? (rawRange as 'today' | '7d' | '30d' | 'month' | 'year')
          : '30d';
        const data = await service.getAdminAnalytics(range);
        sendData(res, 200, data);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/admin/services',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const query = validateListServiceOrdersQuery(req.query as Record<string, unknown>);
        const { items, meta } = await service.listAllServiceOrdersForAdmin(query);
        sendData(res, 200, items, meta as unknown as Record<string, unknown>);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/admin/products',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const query = validateListProductOrdersQuery(req.query as Record<string, unknown>);
        const { items, meta } = await service.listAllProductOrdersForAdmin(query);
        sendData(res, 200, items, meta as unknown as Record<string, unknown>);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/admin/services/:id/status',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const orderId = parsePositiveId(req.params.id, 'id');
        const { status, reason } = validateUpdateServiceOrderStatusInput(req.body);
        const updated = await service.updateServiceOrderStatusByAdmin(
          getPrincipal(req),
          orderId,
          status,
          reason,
        );
        sendData(res, 200, updated);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/admin/products/:id/status',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const orderId = parsePositiveId(req.params.id, 'id');
        const { status, reason } = validateUpdateProductOrderStatusInput(req.body);
        const updated = await service.updateProductOrderStatusByAdmin(
          getPrincipal(req),
          orderId,
          status,
          reason,
        );
        sendData(res, 200, updated);
      } catch (err) {
        next(err);
      }
    },
  );

  // ---------------------------------------------------------------------------
  // STAFF: Assigned Service Orders ONLY (`/api/v1/orders/staff/services`)
  // ---------------------------------------------------------------------------

  router.get(
    '/staff/services',
    requireRoles('STAFF'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const query = validateListServiceOrdersQuery(req.query as Record<string, unknown>);
        const { items, meta } = await service.listAssignedServiceOrdersForStaff(
          getPrincipal(req),
          query,
        );
        sendData(res, 200, items, meta as unknown as Record<string, unknown>);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
