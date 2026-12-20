import type { Express } from 'express';
import {
  type IsolatedMysqlDatabase,
  createMicroserviceApp,
  isDirectExecution,
  loadMonorepoEnv,
  readPortEnv,
  startHttpServer,
} from '@cleanhome/shared';
import { createCatalogDatabase } from './database.js';

loadMonorepoEnv();

export function createCatalogServiceApp(database: IsolatedMysqlDatabase): Express {
  return createMicroserviceApp({
    service: 'catalog-service',
    responsibility:
      'Home cleaning service categories, cleaning services, durations, images, and service pricing. Exclusively owns cleanhome_catalog schema.',
    database,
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
