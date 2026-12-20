import type { Express } from 'express';
import {
  type IsolatedMysqlDatabase,
  createMicroserviceApp,
  isDirectExecution,
  loadMonorepoEnv,
  readPortEnv,
  startHttpServer,
} from '@cleanhome/shared';
import { createOrderDatabase } from './database.js';

loadMonorepoEnv();

export function createOrderServiceApp(database: IsolatedMysqlDatabase): Express {
  return createMicroserviceApp({
    service: 'order-service',
    responsibility:
      'Orchestrates two distinct business aggregates: Service Orders (cleaning bookings) and Product Orders (online cleaning product purchases). Exclusively owns cleanhome_order schema.',
    database,
  });
}

if (isDirectExecution(import.meta.url)) {
  const port = readPortEnv('ORDER_SERVICE_PORT', 4005);
  const database = createOrderDatabase();
  const app = createOrderServiceApp(database);

  startHttpServer(app, {
    service: 'order-service',
    port,
    onShutdown: () => database.close(),
  });
}
