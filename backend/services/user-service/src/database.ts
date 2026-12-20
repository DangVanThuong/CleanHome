import { IsolatedMysqlDatabase, readServiceDatabaseConfig } from '@cleanhome/shared';

export const USER_OWNED_TABLES = ['users', 'user_profiles', 'user_addresses'] as const;

export function createUserDatabase(): IsolatedMysqlDatabase {
  return new IsolatedMysqlDatabase(readServiceDatabaseConfig('USER', 'cleanhome_user'), {
    expectedTables: USER_OWNED_TABLES,
  });
}
