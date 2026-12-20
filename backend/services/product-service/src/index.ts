import type { Express } from 'express';
import {
  type IsolatedMysqlDatabase,
  type JwtAuthConfig,
  createMicroserviceApp,
  isDirectExecution,
  loadMonorepoEnv,
  readJwtAuthConfig,
  readPortEnv,
  startHttpServer,
} from '@cleanhome/shared';
import { createProductDatabase } from './database.js';
import { ProductRepository } from './repository.js';
import { createProductRouter } from './routes.js';
import { ProductService } from './service.js';

export { PRODUCT_OWNED_TABLES, createProductDatabase } from './database.js';
export { ProductRepository } from './repository.js';
export { ProductService } from './service.js';

loadMonorepoEnv();

export interface CreateProductAppOptions {
  jwtConfig?: JwtAuthConfig;
}

export function createProductServiceApp(
  database: IsolatedMysqlDatabase,
  options: CreateProductAppOptions = {},
): Express {
  const jwtConfig = options.jwtConfig ?? readJwtAuthConfig();
  const repository = new ProductRepository(database);
  const service = new ProductService(repository);

  return createMicroserviceApp({
    service: 'product-service',
    responsibility:
      'Cleaning product categories, product catalog, SKU variants, attributes, images, and immutable price history. Exclusively owns cleanhome_product schema (stock belongs to inventory-service).',
    database,
    registerRoutes(app) {
      app.use('/api/v1/products', createProductRouter(service, jwtConfig));
    },
  });
}

if (isDirectExecution(import.meta.url)) {
  const port = readPortEnv('PRODUCT_SERVICE_PORT', 4004);
  const database = createProductDatabase();
  const app = createProductServiceApp(database);

  startHttpServer(app, {
    service: 'product-service',
    port,
    onShutdown: () => database.close(),
  });
}
