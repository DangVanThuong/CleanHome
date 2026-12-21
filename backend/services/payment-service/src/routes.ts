import { Router, type NextFunction, type Request, type Response } from 'express';
import type { ApiSuccessEnvelope, AuthenticatedPrincipal } from '@cleanhome/contracts';
import { AppHttpError, type JwtAuthConfig, requireJwtAuth, requireRoles } from '@cleanhome/shared';
import type { PaymentService } from './service.js';
import {
  parsePositiveId,
  validateConfirmAmountInput,
  validateCreatePaymentInput,
  validateIdempotencyKey,
  validateRefundInput,
  validateRejectTransferInput,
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

export function createPaymentRouter(service: PaymentService, jwtConfig?: JwtAuthConfig): Router {
  const router = Router();
  const authenticate = requireJwtAuth(jwtConfig);

  // ---------------------------------------------------------------------------
  // VNPAY Callbacks (Public — verified strictly by HMAC-SHA512 signature)
  // ---------------------------------------------------------------------------

  router.get('/vnpay/return', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await service.handleVnpayCallback(
        'RETURN_URL',
        req.query as Record<string, unknown>,
      );
      sendData(res, result.RspCode === '97' ? 400 : 200, result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/vnpay/ipn', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await service.handleVnpayCallback('IPN', req.query as Record<string, unknown>);
      res.status(200).json({ RspCode: result.RspCode, Message: result.Message });
    } catch (err) {
      next(err);
    }
  });

  // ---------------------------------------------------------------------------
  // ADMIN Endpoints (must be before `/:id`)
  // ---------------------------------------------------------------------------

  router.get(
    '/admin/analytics',
    authenticate,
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
    '/admin',
    authenticate,
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const page =
          typeof req.query.page === 'string' && req.query.page.trim()
            ? parsePositiveId(req.query.page.trim(), 'page')
            : 1;
        const limit =
          typeof req.query.limit === 'string' && req.query.limit.trim()
            ? Math.min(100, parsePositiveId(req.query.limit.trim(), 'limit'))
            : 20;
        const { items, meta } = await service.listPaymentsForAdmin(page, limit);
        sendData(res, 200, items, meta as unknown as Record<string, unknown>);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/admin/:id',
    authenticate,
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const paymentId = parsePositiveId(req.params.id, 'id');
        const payment = await service.getPaymentByIdForAdmin(paymentId);
        sendData(res, 200, payment);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/admin/:id/confirm-cash',
    authenticate,
    requireRoles('ADMIN', 'STAFF'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const paymentId = parsePositiveId(req.params.id, 'id');
        const input = validateConfirmAmountInput(req.body);
        const payment = await service.confirmCashPayment(
          getPrincipal(req).userId,
          paymentId,
          input,
        );
        sendData(res, 200, payment);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/admin/:id/confirm-transfer',
    authenticate,
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const paymentId = parsePositiveId(req.params.id, 'id');
        const input = validateConfirmAmountInput(req.body);
        const payment = await service.confirmBankTransfer(
          getPrincipal(req).userId,
          paymentId,
          input,
        );
        sendData(res, 200, payment);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/admin/:id/reject-transfer',
    authenticate,
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const paymentId = parsePositiveId(req.params.id, 'id');
        const { reason } = validateRejectTransferInput(req.body);
        const payment = await service.rejectBankTransfer(
          getPrincipal(req).userId,
          paymentId,
          reason,
        );
        sendData(res, 200, payment);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/admin/:id/refunds',
    authenticate,
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const paymentId = parsePositiveId(req.params.id, 'id');
        const idempotencyKey = validateIdempotencyKey(
          req.header('idempotency-key') ?? `refund-${paymentId}-${Date.now()}`,
        );
        const input = validateRefundInput(req.body);
        const payment = await service.refundPayment(
          getPrincipal(req).userId,
          paymentId,
          idempotencyKey,
          input,
        );
        sendData(res, 201, payment);
      } catch (err) {
        next(err);
      }
    },
  );

  // ---------------------------------------------------------------------------
  // CUSTOMER Endpoints
  // ---------------------------------------------------------------------------

  router.post(
    '/',
    authenticate,
    requireRoles('CUSTOMER'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const principal = getPrincipal(req);
        const idempotencyKey = validateIdempotencyKey(req.header('idempotency-key'));
        const input = validateCreatePaymentInput(req.body);
        const authHeader = req.header('authorization') ?? '';
        const clientIp = req.header('x-forwarded-for') || req.ip || '127.0.0.1';
        const { payment, created } = await service.createPayment(
          principal,
          authHeader,
          idempotencyKey,
          clientIp,
          input,
        );
        sendData(res, created ? 201 : 200, payment, { idempotentReplay: !created });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/order/:orderId',
    authenticate,
    requireRoles('CUSTOMER'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const orderId = parsePositiveId(req.params.orderId, 'orderId');
        const payment = await service.getCustomerPaymentByOrderId(getPrincipal(req), orderId);
        sendData(res, 200, payment);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/:id',
    authenticate,
    requireRoles('CUSTOMER'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const paymentId = parsePositiveId(req.params.id, 'id');
        const payment = await service.getCustomerPaymentById(getPrincipal(req), paymentId);
        sendData(res, 200, payment);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:id/cancel',
    authenticate,
    requireRoles('CUSTOMER'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const paymentId = parsePositiveId(req.params.id, 'id');
        const payment = await service.cancelCustomerPayment(getPrincipal(req), paymentId);
        sendData(res, 200, payment);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
