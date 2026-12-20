import type { Express } from 'express';
import {
  type IsolatedMysqlDatabase,
  createMicroserviceApp,
  isDirectExecution,
  loadMonorepoEnv,
  readPortEnv,
  startHttpServer,
} from '@cleanhome/shared';
import { createInventoryDatabase } from './database.js';

export { createInventoryDatabase, INVENTORY_OWNED_TABLES } from './database.js';
export * from './inventory-repository.js';

loadMonorepoEnv();

export function createInventoryServiceApp(database: IsolatedMysqlDatabase): Express {
  return createMicroserviceApp({
    service: 'inventory-service',
    responsibility:
      'Product stock quantities, inbound/outbound stock movements, checkout stock reservations, and overselling prevention. Exclusively owns cleanhome_inventory schema.',
    database,
  });
}

if (isDirectExecution(import.meta.url)) {
  const port = readPortEnv('INVENTORY_SERVICE_PORT', 4007);
  const database = createInventoryDatabase();
  const app = createInventoryServiceApp(database);

  startHttpServer(app, {
    service: 'inventory-service',
    port,
    onShutdown: () => database.close(),
  });
}
