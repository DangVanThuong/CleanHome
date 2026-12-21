import { readPortEnv, readStringEnv } from '@cleanhome/shared';

export interface OrderServiceConfig {
  port: number;
  userServiceUrl: string;
  catalogServiceUrl: string;
  productServiceUrl: string;
  inventoryServiceUrl: string;
  enableInventoryIntegration: boolean;
}

export function readOrderServiceConfig(): OrderServiceConfig {
  return {
    port: readPortEnv('ORDER_SERVICE_PORT', 4005),
    userServiceUrl: readStringEnv('USER_SERVICE_URL', 'http://localhost:4002').replace(/\/+$/, ''),
    catalogServiceUrl: readStringEnv('CATALOG_SERVICE_URL', 'http://localhost:4003').replace(
      /\/+$/,
      '',
    ),
    productServiceUrl: readStringEnv('PRODUCT_SERVICE_URL', 'http://localhost:4004').replace(
      /\/+$/,
      '',
    ),
    inventoryServiceUrl: readStringEnv('INVENTORY_SERVICE_URL', 'http://localhost:4007').replace(
      /\/+$/,
      '',
    ),
    enableInventoryIntegration: true,
  };
}
