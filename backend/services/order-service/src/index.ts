import type { Express } from 'express';
import {
  type IsolatedMysqlDatabase,
  type JwtAuthConfig,
  createMicroserviceApp,
  isDirectExecution,
  loadMonorepoEnv,
  readJwtAuthConfig,
  startHttpServer,
} from '@cleanhome/shared';
import { OrderUpstreamClients } from './clients.js';
import { type OrderServiceConfig, readOrderServiceConfig } from './config.js';
import { createOrderDatabase } from './database.js';
import { OrderInventoryClient } from './inventory-client.js';
import { OrderRepository } from './repository.js';
import { createOrderRouter } from './routes.js';
import { OrderService } from './service.js';

export { ORDER_OWNED_TABLES, createOrderDatabase } from './database.js';
export { readOrderServiceConfig } from './config.js';
export { OrderInventoryClient } from './inventory-client.js';
export { OrderRepository } from './repository.js';
export { OrderService } from './service.js';

loadMonorepoEnv();

export interface CreateOrderAppOptions {
  jwtConfig?: JwtAuthConfig;
  config?: Partial<OrderServiceConfig>;
}

export function createOrderServiceApp(
  database: IsolatedMysqlDatabase,
  options: CreateOrderAppOptions = {},
): Express {
  const jwtConfig = options.jwtConfig ?? readJwtAuthConfig();
  const config: OrderServiceConfig = {
    ...readOrderServiceConfig(),
    ...options.config,
  };
  const repository = new OrderRepository(database);
  const clients = new OrderUpstreamClients(config);
  const inventoryClient = new OrderInventoryClient(config);
  const service = new OrderService(repository, clients, inventoryClient);

  return createMicroserviceApp({
    service: 'order-service',
    responsibility:
      'Orchestrates two distinct business aggregates: Service Orders (cleaning bookings) and Product Orders (online cleaning product purchases). Exclusively owns cleanhome_order schema.',
    database,
    registerRoutes(app) {
      app.use('/api/v1/orders', createOrderRouter(service, jwtConfig));
    },
  });
}

if (isDirectExecution(import.meta.url)) {
  const config = readOrderServiceConfig();
  const database = createOrderDatabase();
  const app = createOrderServiceApp(database, { config });

  startHttpServer(app, {
    service: 'order-service',
    port: config.port,
    onShutdown: () => database.close(),
  });
}
