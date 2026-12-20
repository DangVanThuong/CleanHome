import { IsolatedMysqlDatabase, readServiceDatabaseConfig } from '@cleanhome/shared';

export const STAFF_OWNED_TABLES = [
  'staff_profiles',
  'staff_schedules',
  'staff_availability',
  'staff_service_history',
  'staff_skills',
  'staff_profile_skills',
  'staff_leave_requests',
  'staff_job_notes',
] as const;

export function createStaffDatabase(): IsolatedMysqlDatabase {
  return new IsolatedMysqlDatabase(readServiceDatabaseConfig('STAFF', 'cleanhome_staff'), {
    expectedTables: STAFF_OWNED_TABLES,
  });
}
