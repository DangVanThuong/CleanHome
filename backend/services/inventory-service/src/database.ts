import { IsolatedMysqlDatabase, readServiceDatabaseConfig } from '@cleanhome/shared';

export const INVENTORY_OWNED_TABLES = [
  'warehouses',
  'inventory_items',
  'inventory_transactions',
  'stock_movements',
  'stock_reservations',
  'stock_adjustments',
] as const;

export function createInventoryDatabase(): IsolatedMysqlDatabase {
  return new IsolatedMysqlDatabase(readServiceDatabaseConfig('INVENTORY', 'cleanhome_inventory'), {
    expectedTables: INVENTORY_OWNED_TABLES,
  });
}
