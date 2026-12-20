export const DATABASE_SERVICES = [
  {
    key: 'auth',
    serviceName: 'auth-service',
    envPrefix: 'AUTH',
    defaultSchema: 'cleanhome_auth',
    defaultUser: 'ch_auth_svc',
  },
  {
    key: 'user',
    serviceName: 'user-service',
    envPrefix: 'USER',
    defaultSchema: 'cleanhome_user',
    defaultUser: 'ch_user_svc',
  },
  {
    key: 'catalog',
    serviceName: 'catalog-service',
    envPrefix: 'CATALOG',
    defaultSchema: 'cleanhome_catalog',
    defaultUser: 'ch_catalog_svc',
  },
  {
    key: 'product',
    serviceName: 'product-service',
    envPrefix: 'PRODUCT',
    defaultSchema: 'cleanhome_product',
    defaultUser: 'ch_product_svc',
  },
  {
    key: 'order',
    serviceName: 'order-service',
    envPrefix: 'ORDER',
    defaultSchema: 'cleanhome_order',
    defaultUser: 'ch_order_svc',
  },
  {
    key: 'staff',
    serviceName: 'staff-service',
    envPrefix: 'STAFF',
    defaultSchema: 'cleanhome_staff',
    defaultUser: 'ch_staff_svc',
  },
  {
    key: 'inventory',
    serviceName: 'inventory-service',
    envPrefix: 'INVENTORY',
    defaultSchema: 'cleanhome_inventory',
    defaultUser: 'ch_inventory_svc',
  },
  {
    key: 'payment',
    serviceName: 'payment-service',
    envPrefix: 'PAYMENT',
    defaultSchema: 'cleanhome_payment',
    defaultUser: 'ch_payment_svc',
  },
];

export function resolveServiceTargets(filterKey) {
  if (!filterKey || filterKey === 'all') {
    return DATABASE_SERVICES;
  }
  const found = DATABASE_SERVICES.find(
    (item) => item.key === filterKey || item.serviceName === filterKey,
  );
  if (!found) {
    const valid = DATABASE_SERVICES.map((item) => item.key).join(', ');
    throw new Error(`Unknown database service "${filterKey}". Valid options: ${valid}`);
  }
  return [found];
}

export function isLoopbackDbHost(host) {
  return ['127.0.0.1', 'localhost', '::1'].includes(String(host).trim().toLowerCase());
}

export function buildServiceMysqlConfig(svc, env = process.env) {
  const host = (env.DB_HOST || '127.0.0.1').trim();
  const port = Number(env.DB_PORT || 3306);
  const database = (env[`${svc.envPrefix}_DB_NAME`] || svc.defaultSchema).trim();
  const user = (env[`${svc.envPrefix}_DB_USER`] || env.MYSQL_APP_USER || svc.defaultUser).trim();
  const password = env[`${svc.envPrefix}_DB_PASSWORD`] ?? env.MYSQL_APP_PASSWORD ?? '';

  if (!password || password.startsWith('replace_with_')) {
    throw new Error(
      `Credentials for ${svc.serviceName} (${svc.envPrefix}_DB_PASSWORD) are not configured in .env. Run "npm run db:provision" or configure .env.`,
    );
  }

  return {
    host,
    port,
    database,
    user,
    password,
    timezone: 'Z',
    charset: 'utf8mb4',
    allowPublicKeyRetrieval: isLoopbackDbHost(host),
  };
}
