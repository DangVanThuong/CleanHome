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
import { createInventoryDatabase } from './database.js';
import { type InternalServiceAuthConfig, readInternalServiceAuthConfig } from './internal-auth.js';
import { createInventoryRouter } from './routes.js';
import { InventoryService } from './service.js';

export { createInventoryDatabase, INVENTORY_OWNED_TABLES } from './database.js';
export * from './inventory-repository.js';
export {
  readInternalServiceAuthConfig,
  requireInternalServiceAuth,
  signInternalServiceToken,
} from './internal-auth.js';
export { InventoryService } from './service.js';

loadMonorepoEnv();

export interface CreateInventoryAppOptions {
  jwtConfig?: JwtAuthConfig;
  internalAuthConfig?: InternalServiceAuthConfig;
}

export function createInventoryServiceApp(
  database: IsolatedMysqlDatabase,
  options: CreateInventoryAppOptions = {},
): Express {
  const jwtConfig = options.jwtConfig ?? readJwtAuthConfig();
  const internalAuthConfig = options.internalAuthConfig ?? readInternalServiceAuthConfig();
  const service = new InventoryService(database);

  return createMicroserviceApp({
    service: 'inventory-service',
    responsibility:
      'Product stock quantities, inbound/outbound stock movements, checkout stock reservations, and overselling prevention. Exclusively owns cleanhome_inventory schema.',
    database,
    registerRoutes(app) {
      app.use('/api/v1/inventory', createInventoryRouter(service, jwtConfig, internalAuthConfig));
    },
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
