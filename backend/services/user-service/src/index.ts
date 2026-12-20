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
import { createUserDatabase } from './database.js';
import { UserRepository } from './repository.js';
import { createUserRouter } from './routes.js';
import { UserService } from './service.js';

export { USER_OWNED_TABLES, createUserDatabase } from './database.js';
export { UserRepository } from './repository.js';
export { UserService } from './service.js';

loadMonorepoEnv();

export interface CreateUserAppOptions {
  jwtConfig?: JwtAuthConfig;
}

export function createUserServiceApp(
  database: IsolatedMysqlDatabase,
  options: CreateUserAppOptions = {},
): Express {
  const jwtConfig = options.jwtConfig ?? readJwtAuthConfig();
  const repository = new UserRepository(database);
  const service = new UserService(repository);

  return createMicroserviceApp({
    service: 'user-service',
    responsibility:
      'Customer profiles, service & delivery addresses, and customer directory management. Exclusively owns cleanhome_user schema.',
    database,
    registerRoutes(app) {
      app.use('/api/v1/users', createUserRouter(service, jwtConfig));
    },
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
