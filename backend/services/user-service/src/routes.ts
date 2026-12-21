import { Router, type NextFunction, type Request, type Response } from 'express';
import type { ApiSuccessEnvelope, AuthenticatedPrincipal } from '@cleanhome/contracts';
import { AppHttpError, type JwtAuthConfig, requireJwtAuth, requireRoles } from '@cleanhome/shared';
import type { UserService } from './service.js';
import {
  parsePositiveId,
  validateCreateAddressInput,
  validateListUsersQuery,
  validateUpdateAddressInput,
  validateUpdateProfileInput,
} from './validation.js';

function getPrincipal(req: Request): AuthenticatedPrincipal {
  if (!req.authUser) {
    throw new AppHttpError(401, 'AUTH_TOKEN_REQUIRED', 'Authentication is required.');
  }
  return req.authUser;
}

function sendData<T>(res: Response, statusCode: number, data: T): void {
  const body: ApiSuccessEnvelope<T> = { data };
  res.status(statusCode).json(body);
}

export function createUserRouter(service: UserService, jwtConfig?: JwtAuthConfig): Router {
  const router = Router();

  // All User Service routes require a valid JWT Access Token
  router.use(requireJwtAuth(jwtConfig));

  router.get('/me', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profile = await service.getMyProfile(getPrincipal(req));
      sendData(res, 200, profile);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/me', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const patch = validateUpdateProfileInput(req.body);
      const profile = await service.updateMyProfile(getPrincipal(req), patch);
      sendData(res, 200, profile);
    } catch (err) {
      next(err);
    }
  });

  router.get('/me/addresses', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const addresses = await service.listMyAddresses(getPrincipal(req));
      sendData(res, 200, addresses);
    } catch (err) {
      next(err);
    }
  });

  router.post('/me/addresses', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = validateCreateAddressInput(req.body);
      const created = await service.createMyAddress(getPrincipal(req), input);
      sendData(res, 201, created);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/me/addresses/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const addressId = parsePositiveId(req.params.id, 'id');
      const patch = validateUpdateAddressInput(req.body);
      const updated = await service.updateMyAddress(getPrincipal(req), addressId, patch);
      sendData(res, 200, updated);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/me/addresses/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const addressId = parsePositiveId(req.params.id, 'id');
      const result = await service.deleteMyAddress(getPrincipal(req), addressId);
      sendData(res, 200, result);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/me/addresses/:id/default',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const addressId = parsePositiveId(req.params.id, 'id');
        const updated = await service.setMyDefaultAddress(getPrincipal(req), addressId);
        sendData(res, 200, updated);
      } catch (err) {
        next(err);
      }
    },
  );

  // Admin-only endpoint to list users with pagination/search/status filter
  router.get(
    '/',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const query = validateListUsersQuery(req.query as Record<string, unknown>);
        const { items, meta } = await service.listUsers(query);
        const body: ApiSuccessEnvelope<typeof items> = {
          data: items,
          meta: meta as unknown as Record<string, unknown>,
        };
        res.status(200).json(body);
      } catch (err) {
        next(err);
      }
    },
  );

  // Admin-only endpoint to inspect any user profile by ID (must stay after `/me`)
  router.get(
    '/:id',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const targetId = parsePositiveId(req.params.id, 'id');
        const profile = await service.getUserProfileById(targetId);
        sendData(res, 200, profile);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
