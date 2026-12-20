import type { Express } from 'express';
import {
  type IsolatedMysqlDatabase,
  createMicroserviceApp,
  isDirectExecution,
  loadMonorepoEnv,
  readPortEnv,
  startHttpServer,
} from '@cleanhome/shared';
import { createPaymentDatabase } from './database.js';

export { createPaymentDatabase, PAYMENT_OWNED_TABLES } from './database.js';
export * from './payment-repository.js';

loadMonorepoEnv();

export function createPaymentServiceApp(database: IsolatedMysqlDatabase): Express {
  return createMicroserviceApp({
    service: 'payment-service',
    responsibility:
      'Payment records, CASH confirmation, BANK TRANSFER reconciliation, and server-side VNPAY callback/IPN verification. Exclusively owns cleanhome_payment schema.',
    database,
  });
}

if (isDirectExecution(import.meta.url)) {
  const port = readPortEnv('PAYMENT_SERVICE_PORT', 4008);
  const database = createPaymentDatabase();
  const app = createPaymentServiceApp(database);

  startHttpServer(app, {
    service: 'payment-service',
    port,
    onShutdown: () => database.close(),
  });
}
