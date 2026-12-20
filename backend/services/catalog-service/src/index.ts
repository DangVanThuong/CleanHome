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
import { createCatalogDatabase } from './database.js';
import { CatalogRepository } from './repository.js';
import { createCatalogRouter } from './routes.js';
import { CatalogService } from './service.js';

export { CATALOG_OWNED_TABLES, createCatalogDatabase } from './database.js';
export { CatalogRepository } from './repository.js';
export { CatalogService } from './service.js';

loadMonorepoEnv();

export interface CreateCatalogAppOptions {
  jwtConfig?: JwtAuthConfig;
}

export function createCatalogServiceApp(
  database: IsolatedMysqlDatabase,
  options: CreateCatalogAppOptions = {},
): Express {
  const jwtConfig = options.jwtConfig ?? readJwtAuthConfig();
  const repository = new CatalogRepository(database);
  const service = new CatalogService(repository);

  return createMicroserviceApp({
    service: 'catalog-service',
    responsibility:
      'Home cleaning service categories, cleaning services, packages, options, durations, images, and versioned service pricing. Exclusively owns cleanhome_catalog schema.',
    database,
    registerRoutes(app) {
      app.use('/api/v1/catalog', createCatalogRouter(service, jwtConfig));
    },
  });
}

if (isDirectExecution(import.meta.url)) {
  const port = readPortEnv('CATALOG_SERVICE_PORT', 4003);
  const database = createCatalogDatabase();
  const app = createCatalogServiceApp(database);

  startHttpServer(app, {
    service: 'catalog-service',
    port,
    onShutdown: () => database.close(),
  });
}
