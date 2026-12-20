import type { Express } from 'express';
import {
  type IsolatedMysqlDatabase,
  createMicroserviceApp,
  isDirectExecution,
  loadMonorepoEnv,
  startHttpServer,
} from '@cleanhome/shared';
import { type AuthServiceConfig, readAuthServiceConfig } from './config.js';
import { createAuthDatabase } from './database.js';
import { AuthRepository } from './repository.js';
import { createAuthRouter } from './routes.js';
import { AuthService, type PasswordResetDispatchHook } from './service.js';

export { AUTH_OWNED_TABLES, createAuthDatabase } from './database.js';
export { type AuthServiceConfig, readAuthServiceConfig } from './config.js';
export { hashPasswordBcrypt, sha256Hex, signAccessToken, signRefreshToken } from './crypto.js';
export { AuthRepository } from './repository.js';
export { AuthService, type PasswordResetDispatchHook } from './service.js';

loadMonorepoEnv();

export interface CreateAuthAppOptions {
  config?: AuthServiceConfig;
  onPasswordResetIssued?: PasswordResetDispatchHook;
}

export function createAuthServiceApp(
  database: IsolatedMysqlDatabase,
  options: CreateAuthAppOptions = {},
): Express {
  const config = options.config ?? readAuthServiceConfig();
  const repository = new AuthRepository(database);
  const service = new AuthService(repository, config, {
    onPasswordResetIssued: options.onPasswordResetIssued,
  });

  return createMicroserviceApp({
    service: 'auth-service',
    responsibility:
      'Authentication, account registration, login credentials, JWT access/refresh tokens, and RBAC token claims. Exclusively owns cleanhome_auth schema.',
    database,
    registerRoutes(app) {
      app.use('/api/v1/auth', createAuthRouter(service, config));
    },
  });
}

if (isDirectExecution(import.meta.url)) {
  const config = readAuthServiceConfig();
  const database = createAuthDatabase();
  const app = createAuthServiceApp(database, { config });

  startHttpServer(app, {
    service: 'auth-service',
    port: config.port,
    onShutdown: () => database.close(),
  });
}
