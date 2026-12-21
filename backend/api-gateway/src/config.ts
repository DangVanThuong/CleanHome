import type { ServiceIdentifier } from '@cleanhome/contracts';
import {
  type JwtAuthConfig,
  loadMonorepoEnv,
  readJwtAuthConfig,
  readPortEnv,
  readStringEnv,
} from '@cleanhome/shared';

loadMonorepoEnv();

export interface DownstreamServiceTarget {
  service: Exclude<ServiceIdentifier, 'api-gateway'>;
  baseUrl: string;
}

export interface ApiGatewayConfig {
  port: number;
  environment: string;
  authServiceUrl: string;
  userServiceUrl: string;
  catalogServiceUrl: string;
  productServiceUrl: string;
  orderServiceUrl: string;
  staffServiceUrl: string;
  inventoryServiceUrl: string;
  paymentServiceUrl: string;
  jwt?: JwtAuthConfig;
  downstreamServices: DownstreamServiceTarget[];
}

export function getGatewayConfig(): ApiGatewayConfig {
  const authServiceUrl = readStringEnv('AUTH_SERVICE_URL', 'http://localhost:4001');
  const userServiceUrl = readStringEnv('USER_SERVICE_URL', 'http://localhost:4002');
  const catalogServiceUrl = readStringEnv('CATALOG_SERVICE_URL', 'http://localhost:4003');
  const productServiceUrl = readStringEnv('PRODUCT_SERVICE_URL', 'http://localhost:4004');
  const orderServiceUrl = readStringEnv('ORDER_SERVICE_URL', 'http://localhost:4005');
  const staffServiceUrl = readStringEnv('STAFF_SERVICE_URL', 'http://localhost:4006');
  const inventoryServiceUrl = readStringEnv('INVENTORY_SERVICE_URL', 'http://localhost:4007');
  const paymentServiceUrl = readStringEnv('PAYMENT_SERVICE_URL', 'http://localhost:4008');
  let jwtConfig: JwtAuthConfig | undefined;
  try {
    jwtConfig = readJwtAuthConfig();
  } catch {
    jwtConfig = undefined;
  }

  return {
    port: readPortEnv('API_GATEWAY_PORT', 4000),
    environment: readStringEnv('NODE_ENV', 'development'),
    authServiceUrl,
    userServiceUrl,
    catalogServiceUrl,
    productServiceUrl,
    orderServiceUrl,
    staffServiceUrl,
    inventoryServiceUrl,
    paymentServiceUrl,
    jwt: jwtConfig,
    downstreamServices: [
      {
        service: 'auth-service',
        baseUrl: authServiceUrl,
      },
      {
        service: 'user-service',
        baseUrl: userServiceUrl,
      },
      {
        service: 'catalog-service',
        baseUrl: catalogServiceUrl,
      },
      {
        service: 'product-service',
        baseUrl: productServiceUrl,
      },
      {
        service: 'order-service',
        baseUrl: orderServiceUrl,
      },
      {
        service: 'staff-service',
        baseUrl: staffServiceUrl,
      },
      {
        service: 'inventory-service',
        baseUrl: inventoryServiceUrl,
      },
      {
        service: 'payment-service',
        baseUrl: paymentServiceUrl,
      },
    ],
  };
}
