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
import { type PaymentServiceConfig, readPaymentServiceConfig } from './config.js';
import { createPaymentDatabase } from './database.js';
import { PaymentOrderClient } from './order-client.js';
import { createPaymentRouter } from './routes.js';
import { PaymentService } from './service.js';

export { createPaymentDatabase, PAYMENT_OWNED_TABLES } from './database.js';
export * from './payment-repository.js';
export { readPaymentServiceConfig } from './config.js';
export { buildVnpayPaymentUrl, computeVnpayHmacSha512, verifyVnpaySignature } from './vnpay.js';
export { PaymentService } from './service.js';

loadMonorepoEnv();

export interface CreatePaymentAppOptions {
  jwtConfig?: JwtAuthConfig;
  config?: Partial<PaymentServiceConfig>;
}

export function createPaymentServiceApp(
  database: IsolatedMysqlDatabase,
  options: CreatePaymentAppOptions = {},
): Express {
  const jwtConfig = options.jwtConfig ?? readJwtAuthConfig();
  const config: PaymentServiceConfig = {
    ...readPaymentServiceConfig(),
    ...options.config,
  };
  const orderClient = new PaymentOrderClient(config);
  const service = new PaymentService(database, config, orderClient);

  return createMicroserviceApp({
    service: 'payment-service',
    responsibility:
      'Payment records, CASH confirmation, BANK TRANSFER reconciliation, VNPAY checkout/IPN, and refunds. Exclusively owns cleanhome_payment schema.',
    database,
    registerRoutes(app) {
      app.use('/api/v1/payments', createPaymentRouter(service, jwtConfig));
    },
  });
}

if (isDirectExecution(import.meta.url)) {
  const config = readPaymentServiceConfig();
  const database = createPaymentDatabase();
  const app = createPaymentServiceApp(database, { config });

  startHttpServer(app, {
    service: 'payment-service',
    port: config.port,
    onShutdown: () => database.close(),
  });
}
