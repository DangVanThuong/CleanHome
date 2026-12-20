import { IsolatedMysqlDatabase, readServiceDatabaseConfig } from '@cleanhome/shared';

export const CATALOG_OWNED_TABLES = [
  'service_categories',
  'services',
  'service_options',
  'service_prices',
  'service_images',
] as const;

export function createCatalogDatabase(): IsolatedMysqlDatabase {
  return new IsolatedMysqlDatabase(readServiceDatabaseConfig('CATALOG', 'cleanhome_catalog'), {
    expectedTables: CATALOG_OWNED_TABLES,
  });
}
