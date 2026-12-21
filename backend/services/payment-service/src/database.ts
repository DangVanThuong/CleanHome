import { IsolatedMysqlDatabase, readServiceDatabaseConfig } from '@cleanhome/shared';

export const PAYMENT_OWNED_TABLES = [
  'payment_methods',
  'payments',
  'payment_transactions',
  'payment_callbacks',
  'payment_reconciliations',
  'payment_status_history',
  'payment_refunds',
] as const;

export function createPaymentDatabase(): IsolatedMysqlDatabase {
  return new IsolatedMysqlDatabase(readServiceDatabaseConfig('PAYMENT', 'cleanhome_payment'), {
    expectedTables: PAYMENT_OWNED_TABLES,
  });
}
