import { IsolatedMysqlDatabase, readServiceDatabaseConfig } from '@cleanhome/shared';

export const STAFF_OWNED_TABLES = [
  'staff_profiles',
  'staff_schedules',
  'staff_availability',
  'staff_service_history',
] as const;

export function createStaffDatabase(): IsolatedMysqlDatabase {
  return new IsolatedMysqlDatabase(readServiceDatabaseConfig('STAFF', 'cleanhome_staff'), {
    expectedTables: STAFF_OWNED_TABLES,
  });
}
