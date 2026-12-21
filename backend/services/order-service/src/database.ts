import { IsolatedMysqlDatabase, readServiceDatabaseConfig } from '@cleanhome/shared';

export const ORDER_OWNED_TABLES = [
  'service_orders',
  'service_order_items',
  'service_order_addresses',
  'service_order_assignments',
  'service_order_status_history',
  'product_orders',
  'product_order_items',
  'product_order_addresses',
  'product_order_status_history',
  'product_order_inventory_reservations',
  'order_integration_tasks',
] as const;

export function createOrderDatabase(): IsolatedMysqlDatabase {
  return new IsolatedMysqlDatabase(readServiceDatabaseConfig('ORDER', 'cleanhome_order'), {
    expectedTables: ORDER_OWNED_TABLES,
  });
}
