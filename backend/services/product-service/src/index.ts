import type { Express } from 'express';
import {
  type IsolatedMysqlDatabase,
  createMicroserviceApp,
  isDirectExecution,
  loadMonorepoEnv,
  readPortEnv,
  startHttpServer,
} from '@cleanhome/shared';
import { createProductDatabase } from './database.js';

loadMonorepoEnv();

export function createProductServiceApp(database: IsolatedMysqlDatabase): Express {
  return createMicroserviceApp({
    service: 'product-service',
    responsibility:
      'Cleaning product categories, product catalog, product details, SKU variants, images, and shopping carts. Exclusively owns cleanhome_product schema.',
    database,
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
