import type { Express } from 'express';
import {
  type IsolatedMysqlDatabase,
  createMicroserviceApp,
  isDirectExecution,
  loadMonorepoEnv,
  readPortEnv,
  startHttpServer,
} from '@cleanhome/shared';
import { createAuthDatabase } from './database.js';

loadMonorepoEnv();

export function createAuthServiceApp(database: IsolatedMysqlDatabase): Express {
  return createMicroserviceApp({
    service: 'auth-service',
    responsibility:
      'Authentication, account registration, login credentials, JWT access/refresh tokens, and RBAC token claims. Exclusively owns cleanhome_auth schema.',
    database,
  });
}

if (isDirectExecution(import.meta.url)) {
  const port = readPortEnv('AUTH_SERVICE_PORT', 4001);
  const database = createAuthDatabase();
  const app = createAuthServiceApp(database);

  startHttpServer(app, {
    service: 'auth-service',
    port,
    onShutdown: () => database.close(),
  });
}
