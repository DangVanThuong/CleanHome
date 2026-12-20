import { readPortEnv, readStringEnv } from '@cleanhome/shared';

export interface StaffServiceConfig {
  port: number;
  orderServiceUrl: string;
}

export function readStaffServiceConfig(): StaffServiceConfig {
  return {
    port: readPortEnv('STAFF_SERVICE_PORT', 4006),
    orderServiceUrl: readStringEnv('ORDER_SERVICE_URL', 'http://localhost:4005').replace(
      /\/+$/,
      '',
    ),
  };
}
