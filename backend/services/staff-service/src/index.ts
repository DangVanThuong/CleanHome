import type { Express } from 'express';
import {
  type IsolatedMysqlDatabase,
  createMicroserviceApp,
  isDirectExecution,
  loadMonorepoEnv,
  readPortEnv,
  startHttpServer,
} from '@cleanhome/shared';
import { createStaffDatabase } from './database.js';

loadMonorepoEnv();

export function createStaffServiceApp(database: IsolatedMysqlDatabase): Express {
  return createMicroserviceApp({
    service: 'staff-service',
    responsibility:
      'Staff profiles, work schedules, service job assignments, and job execution progress transitions. Exclusively owns cleanhome_staff schema.',
    database,
  });
}

if (isDirectExecution(import.meta.url)) {
  const port = readPortEnv('STAFF_SERVICE_PORT', 4006);
  const database = createStaffDatabase();
  const app = createStaffServiceApp(database);

  startHttpServer(app, {
    service: 'staff-service',
    port,
    onShutdown: () => database.close(),
  });
}
