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
import type { ProductService } from './service.js';
import {
  parsePositiveId,
  validateCreateCategoryInput,
  validateCreateProductInput,
  validateCreateVariantInput,
  validateListCategoriesQuery,
  validateListProductsQuery,
  validateUpdateCategoryInput,
  validateUpdateProductInput,
  validateUpdateVariantInput,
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

export function createProductRouter(service: ProductService, jwtConfig?: JwtAuthConfig): Router {
  const router = Router();
  const optionalAuth = optionalJwtAuth(jwtConfig);
  const adminOnly: RequestHandler[] = [requireJwtAuth(jwtConfig), requireRoles('ADMIN')];

  // ---------------------------------------------------------------------------
  // Categories (MUST be registered before `/:id`)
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
  // Variant routes (`/variants/:id` MUST be registered before `/:id`)
  // ---------------------------------------------------------------------------

  router.patch(
    '/variants/:id',
    ...adminOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const variantId = parsePositiveId(req.params.id, 'id');
        const patch = validateUpdateVariantInput(req.body);
        const updated = await service.updateVariant(variantId, patch);
        sendData(res, 200, updated);
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete(
    '/variants/:id',
    ...adminOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const variantId = parsePositiveId(req.params.id, 'id');
        const result = await service.deleteVariant(variantId);
        sendData(res, 200, result);
      } catch (err) {
        next(err);
      }
    },
  );

  // ---------------------------------------------------------------------------
  // Products
  // ---------------------------------------------------------------------------

  router.get('/', optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = validateListProductsQuery(
        req.query as Record<string, unknown>,
        isAdminRequest(req),
      );
      const { items, meta } = await service.listProducts(query);
      sendData(res, 200, items, meta as unknown as Record<string, unknown>);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', ...adminOnly, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = validateCreateProductInput(req.body);
      const created = await service.createProduct(input);
      sendData(res, 201, created);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:id/variants',
    ...adminOnly,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const productId = parsePositiveId(req.params.id, 'id');
        const input = validateCreateVariantInput(req.body);
        const created = await service.createVariant(productId, input);
        sendData(res, 201, created);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/:id', optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const productId = parsePositiveId(req.params.id, 'id');
      const product = await service.getProductById(productId, isAdminRequest(req));
      sendData(res, 200, product);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id', ...adminOnly, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const productId = parsePositiveId(req.params.id, 'id');
      const patch = validateUpdateProductInput(req.body);
      const updated = await service.updateProduct(productId, patch);
      sendData(res, 200, updated);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', ...adminOnly, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const productId = parsePositiveId(req.params.id, 'id');
      const result = await service.deleteProduct(productId);
      sendData(res, 200, result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
