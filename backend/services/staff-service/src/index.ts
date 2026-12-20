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
import { type StaffServiceConfig, readStaffServiceConfig } from './config.js';
import { createStaffDatabase } from './database.js';
import { StaffOrderClient } from './order-client.js';
import { StaffRepository } from './repository.js';
import { createStaffRouter } from './routes.js';
import { StaffService } from './service.js';

export { STAFF_OWNED_TABLES, createStaffDatabase } from './database.js';
export { readStaffServiceConfig } from './config.js';
export { StaffRepository } from './repository.js';
export { StaffService } from './service.js';

loadMonorepoEnv();

export interface CreateStaffAppOptions {
  jwtConfig?: JwtAuthConfig;
  config?: Partial<StaffServiceConfig>;
}

export function createStaffServiceApp(
  database: IsolatedMysqlDatabase,
  options: CreateStaffAppOptions = {},
): Express {
  const jwtConfig = options.jwtConfig ?? readJwtAuthConfig();
  const config: StaffServiceConfig = {
    ...readStaffServiceConfig(),
    ...options.config,
  };
  const repository = new StaffRepository(database);
  const orderClient = new StaffOrderClient(config, jwtConfig);
  const service = new StaffService(repository, orderClient);

  return createMicroserviceApp({
    service: 'staff-service',
    responsibility:
      'Staff profiles, skills, work schedules, leave requests, service job assignments, and job execution progress transitions. Exclusively owns cleanhome_staff schema.',
    database,
    registerRoutes(app) {
      app.use('/api/v1/staff', createStaffRouter(service, jwtConfig));
    },
  });
}

if (isDirectExecution(import.meta.url)) {
  const config = readStaffServiceConfig();
  const database = createStaffDatabase();
  const app = createStaffServiceApp(database, { config });

  startHttpServer(app, {
    service: 'staff-service',
    port: config.port,
    onShutdown: () => database.close(),
  });
}
