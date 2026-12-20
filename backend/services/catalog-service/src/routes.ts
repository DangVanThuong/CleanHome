import {
  Router,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from 'express';
import type { ApiSuccessEnvelope } from '@cleanhome/contracts';
import {
  type JwtAuthConfig,
  extractBearerToken,
  requireJwtAuth,
  requireRoles,
  verifyAccessToken,
} from '@cleanhome/shared';
import type { CatalogService } from './service.js';
import {
  parsePositiveId,
  validateCreateCategoryInput,
  validateCreateOptionInput,
  validateCreatePackageInput,
  validateCreateServiceInput,
  validateListCategoriesQuery,
  validateListServicesQuery,
  validateUpdateCategoryInput,
  validateUpdateOptionInput,
  validateUpdatePackageInput,
  validateUpdateServiceInput,
} from './validation.js';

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

function sendData<T>(
  res: Response,
  statusCode: number,
  data: T,
  meta?: Record<string, unknown>,
): void {
  const body: ApiSuccessEnvelope<T> = meta ? { data, meta } : { data };
  res.status(statusCode).json(body);
}

function isAdminRequest(req: Request): boolean {
  return req.authUser?.role === 'ADMIN';
}

export function createCatalogRouter(service: CatalogService, jwtConfig?: JwtAuthConfig): Router {
  const router = Router();
  const optionalAuth = optionalJwtAuth(jwtConfig);
  const adminOnly: RequestHandler[] = [requireJwtAuth(jwtConfig), requireRoles('ADMIN')];

  // ---------------------------------------------------------------------------
  // Categories
  // ---------------------------------------------------------------------------

  router.get(
    '/categories',
    optionalAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const query = validateListCategoriesQuery(
          req.query as Record<string, unknown>,
          isAdminRequest(req),
        );
        const categories = await service.listCategories(query);
        sendData(res, 200, categories);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/categories/:id',
    optionalAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const categoryId = parsePositiveId(req.params.id, 'id');
        const category = await service.getCategoryById(categoryId, isAdminRequest(req));
        sendData(res, 200, category);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/categories',
    ...adminOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const input = validateCreateCategoryInput(req.body);
        const created = await service.createCategory(input);
        sendData(res, 201, created);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/categories/:id',
    ...adminOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const categoryId = parsePositiveId(req.params.id, 'id');
        const patch = validateUpdateCategoryInput(req.body);
        const updated = await service.updateCategory(categoryId, patch);
        sendData(res, 200, updated);
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete(
    '/categories/:id',
    ...adminOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const categoryId = parsePositiveId(req.params.id, 'id');
        const result = await service.deleteCategory(categoryId);
        sendData(res, 200, result);
      } catch (err) {
        next(err);
      }
    },
  );

  // ---------------------------------------------------------------------------
  // Services
  // ---------------------------------------------------------------------------

  router.get('/services', optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = validateListServicesQuery(
        req.query as Record<string, unknown>,
        isAdminRequest(req),
      );
      const { items, meta } = await service.listServices(query);
      sendData(res, 200, items, meta as unknown as Record<string, unknown>);
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/services/:id',
    optionalAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const serviceId = parsePositiveId(req.params.id, 'id');
        const item = await service.getServiceById(serviceId, isAdminRequest(req));
        sendData(res, 200, item);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/services',
    ...adminOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const input = validateCreateServiceInput(req.body);
        const created = await service.createService(input);
        sendData(res, 201, created);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/services/:id',
    ...adminOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const serviceId = parsePositiveId(req.params.id, 'id');
        const patch = validateUpdateServiceInput(req.body);
        const updated = await service.updateService(serviceId, patch);
        sendData(res, 200, updated);
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete(
    '/services/:id',
    ...adminOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const serviceId = parsePositiveId(req.params.id, 'id');
        const result = await service.deleteService(serviceId);
        sendData(res, 200, result);
      } catch (err) {
        next(err);
      }
    },
  );

  // ---------------------------------------------------------------------------
  // Packages & Options
  // ---------------------------------------------------------------------------

  router.post(
    '/services/:id/packages',
    ...adminOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const serviceId = parsePositiveId(req.params.id, 'id');
        const input = validateCreatePackageInput(req.body);
        const created = await service.createPackage(serviceId, input);
        sendData(res, 201, created);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/packages/:id',
    ...adminOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const packageId = parsePositiveId(req.params.id, 'id');
        const patch = validateUpdatePackageInput(req.body);
        const updated = await service.updatePackage(packageId, patch);
        sendData(res, 200, updated);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/services/:id/options',
    ...adminOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const serviceId = parsePositiveId(req.params.id, 'id');
        const input = validateCreateOptionInput(req.body);
        const created = await service.createOption(serviceId, input);
        sendData(res, 201, created);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/options/:id',
    ...adminOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const optionId = parsePositiveId(req.params.id, 'id');
        const patch = validateUpdateOptionInput(req.body);
        const updated = await service.updateOption(optionId, patch);
        sendData(res, 200, updated);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
