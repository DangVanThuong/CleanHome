import { IsolatedMysqlDatabase, readServiceDatabaseConfig } from '@cleanhome/shared';

export const PRODUCT_OWNED_TABLES = [
  'product_categories',
  'products',
  'product_variants',
  'product_attributes',
  'product_images',
  'product_price_history',
  'carts',
  'cart_items',
] as const;

export function createProductDatabase(): IsolatedMysqlDatabase {
  return new IsolatedMysqlDatabase(readServiceDatabaseConfig('PRODUCT', 'cleanhome_product'), {
    expectedTables: PRODUCT_OWNED_TABLES,
  });
}
