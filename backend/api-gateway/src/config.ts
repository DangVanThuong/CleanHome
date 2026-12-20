import type { ServiceIdentifier } from '@cleanhome/contracts';
import { loadMonorepoEnv, readPortEnv, readStringEnv } from '@cleanhome/shared';

loadMonorepoEnv();

export interface DownstreamServiceTarget {
  service: Exclude<ServiceIdentifier, 'api-gateway'>;
  baseUrl: string;
}

export interface ApiGatewayConfig {
  port: number;
  environment: string;
  downstreamServices: DownstreamServiceTarget[];
}

export function getGatewayConfig(): ApiGatewayConfig {
  return {
    port: readPortEnv('API_GATEWAY_PORT', 4000),
    environment: readStringEnv('NODE_ENV', 'development'),
    downstreamServices: [
      {
        service: 'auth-service',
        baseUrl: readStringEnv('AUTH_SERVICE_URL', 'http://localhost:4001'),
      },
      {
        service: 'user-service',
        baseUrl: readStringEnv('USER_SERVICE_URL', 'http://localhost:4002'),
      },
      {
        service: 'catalog-service',
        baseUrl: readStringEnv('CATALOG_SERVICE_URL', 'http://localhost:4003'),
      },
      {
        service: 'product-service',
        baseUrl: readStringEnv('PRODUCT_SERVICE_URL', 'http://localhost:4004'),
      },
      {
        service: 'order-service',
        baseUrl: readStringEnv('ORDER_SERVICE_URL', 'http://localhost:4005'),
      },
      {
        service: 'staff-service',
        baseUrl: readStringEnv('STAFF_SERVICE_URL', 'http://localhost:4006'),
      },
      {
        service: 'inventory-service',
        baseUrl: readStringEnv('INVENTORY_SERVICE_URL', 'http://localhost:4007'),
      },
      {
        service: 'payment-service',
        baseUrl: readStringEnv('PAYMENT_SERVICE_URL', 'http://localhost:4008'),
      },
    ],
  };
}
