import { IsolatedMysqlDatabase, readServiceDatabaseConfig } from '@cleanhome/shared';

export const AUTH_OWNED_TABLES = [
  'roles',
  'permissions',
  'role_permissions',
  'user_credentials',
  'refresh_tokens',
  'password_reset_tokens',
  'login_attempts',
] as const;

export function createAuthDatabase(): IsolatedMysqlDatabase {
  return new IsolatedMysqlDatabase(readServiceDatabaseConfig('AUTH', 'cleanhome_auth'), {
    expectedTables: AUTH_OWNED_TABLES,
  });
}
