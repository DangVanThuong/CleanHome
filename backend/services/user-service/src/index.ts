import type { Express } from 'express';
import {
  type IsolatedMysqlDatabase,
  createMicroserviceApp,
  isDirectExecution,
  loadMonorepoEnv,
  readPortEnv,
  startHttpServer,
} from '@cleanhome/shared';
import { createUserDatabase } from './database.js';

loadMonorepoEnv();

export function createUserServiceApp(database: IsolatedMysqlDatabase): Express {
  return createMicroserviceApp({
    service: 'user-service',
    responsibility:
      'Customer profiles, service & delivery addresses, and customer directory management. Exclusively owns cleanhome_user schema.',
    database,
  });
}

if (isDirectExecution(import.meta.url)) {
  const port = readPortEnv('USER_SERVICE_PORT', 4002);
  const database = createUserDatabase();
  const app = createUserServiceApp(database);

  startHttpServer(app, {
    service: 'user-service',
    port,
    onShutdown: () => database.close(),
  });
}
