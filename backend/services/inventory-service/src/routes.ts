import { Router, type NextFunction, type Request, type Response } from 'express';
import type { ApiSuccessEnvelope, AuthenticatedPrincipal } from '@cleanhome/contracts';
import { AppHttpError, type JwtAuthConfig, requireJwtAuth, requireRoles } from '@cleanhome/shared';
import { type InternalServiceAuthConfig, requireInternalServiceAuth } from './internal-auth.js';
import type { InventoryService } from './service.js';
import {
  parsePositiveId,
  validateAdjustmentInput,
  validateMinimumStockInput,
  validateReserveStockInput,
  validateSkuParam,
  validateStockInOutInput,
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

export function createInventoryRouter(
  service: InventoryService,
  jwtConfig?: JwtAuthConfig,
  internalAuthConfig?: InternalServiceAuthConfig,
): Router {
  const router = Router();
  const adminOnly = [requireJwtAuth(jwtConfig), requireRoles('ADMIN')];
  const internalOnly = requireInternalServiceAuth(internalAuthConfig);

  // ---------------------------------------------------------------------------
  // INTERNAL SERVICE ENDPOINTS (protected by internal service token)
  // Must be registered BEFORE `/:sku`!
  // ---------------------------------------------------------------------------

  router.post(
    '/internal/reservations',
    internalOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const input = validateReserveStockInput(req.body);
        const reservation = await service.reserveStock(input);
        sendData(res, 201, reservation);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/internal/reservations/:id/commit',
    internalOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const reservationId = parsePositiveId(req.params.id, 'id');
        const reservation = await service.commitReservation(reservationId);
        sendData(res, 200, reservation);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/internal/reservations/:id/release',
    internalOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const reservationId = parsePositiveId(req.params.id, 'id');
        const reason =
          req.body && typeof req.body.reason === 'string' ? req.body.reason.trim() : undefined;
        const reservation = await service.releaseReservation(reservationId, reason);
        sendData(res, 200, reservation);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/internal/reservations/:orderId',
    internalOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const orderId = parsePositiveId(req.params.orderId, 'orderId');
        const list = await service.listReservationsByOrderId(orderId);
        sendData(res, 200, list);
      } catch (err) {
        next(err);
      }
    },
  );

  // ---------------------------------------------------------------------------
  // ADMIN ENDPOINTS (JWT + ADMIN role)
  // ---------------------------------------------------------------------------

  router.get('/', ...adminOnly, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const page =
        typeof req.query.page === 'string' && req.query.page.trim()
          ? parsePositiveId(req.query.page.trim(), 'page')
          : 1;
      const limit =
        typeof req.query.limit === 'string' && req.query.limit.trim()
          ? Math.min(100, parsePositiveId(req.query.limit.trim(), 'limit'))
          : 20;
      const search =
        typeof req.query.search === 'string' && req.query.search.trim()
          ? req.query.search.trim()
          : undefined;
      const { items, meta } = await service.listItems(page, limit, search);
      sendData(res, 200, items, meta as unknown as Record<string, unknown>);
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/low-stock',
    ...adminOnly,
    async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const items = await service.listLowStock();
        sendData(res, 200, items);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/stock-in',
    ...adminOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const input = validateStockInOutInput(req.body);
        const item = await service.stockIn(getPrincipal(req).userId, input);
        sendData(res, 200, item);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/stock-out',
    ...adminOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const input = validateStockInOutInput(req.body);
        const item = await service.stockOut(getPrincipal(req).userId, input);
        sendData(res, 200, item);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/adjustments',
    ...adminOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const input = validateAdjustmentInput(req.body);
        const item = await service.adjustStock(getPrincipal(req).userId, input);
        sendData(res, 200, item);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/:sku/minimum-stock',
    ...adminOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const sku = validateSkuParam(req.params.sku);
        const level = validateMinimumStockInput(req.body);
        const item = await service.updateMinimumStock(sku, level);
        sendData(res, 200, item);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/:sku/history',
    ...adminOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const sku = validateSkuParam(req.params.sku);
        const history = await service.getSkuHistory(sku);
        sendData(res, 200, history);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/:sku', ...adminOnly, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sku = validateSkuParam(req.params.sku);
      const item = await service.getBySku(sku);
      sendData(res, 200, item);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
