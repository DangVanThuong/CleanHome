import { Router, type NextFunction, type Request, type Response } from 'express';
import type { ApiSuccessEnvelope, AuthenticatedPrincipal } from '@cleanhome/contracts';
import { AppHttpError, type JwtAuthConfig, requireJwtAuth, requireRoles } from '@cleanhome/shared';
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
