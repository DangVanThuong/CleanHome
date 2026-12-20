import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const envPath = path.join(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  for (const rawLine of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex > 0) {
      const key = line.slice(0, eqIndex).trim();
      const value = line.slice(eqIndex + 1).trim();
      if (!process.env[key]) {
        process.env[key] = value;
      }
    }
  }
}

const ENDPOINTS = [
  {
    name: 'api-gateway (live)',
    url: `http://localhost:${process.env.API_GATEWAY_PORT || 4000}/health/live`,
  },
  {
    name: 'api-gateway (aggregated)',
    url: `http://localhost:${process.env.API_GATEWAY_PORT || 4000}/api/v1/health`,
  },
  {
    name: 'auth-service (ready)',
    url: `http://localhost:${process.env.AUTH_SERVICE_PORT || 4001}/health/ready`,
  },
  {
    name: 'user-service (ready)',
    url: `http://localhost:${process.env.USER_SERVICE_PORT || 4002}/health/ready`,
  },
  {
    name: 'catalog-service (ready)',
    url: `http://localhost:${process.env.CATALOG_SERVICE_PORT || 4003}/health/ready`,
  },
  {
    name: 'product-service (ready)',
    url: `http://localhost:${process.env.PRODUCT_SERVICE_PORT || 4004}/health/ready`,
  },
  {
    name: 'order-service (ready)',
    url: `http://localhost:${process.env.ORDER_SERVICE_PORT || 4005}/health/ready`,
  },
  {
    name: 'staff-service (ready)',
    url: `http://localhost:${process.env.STAFF_SERVICE_PORT || 4006}/health/ready`,
  },
  {
    name: 'inventory-service (ready)',
    url: `http://localhost:${process.env.INVENTORY_SERVICE_PORT || 4007}/health/ready`,
  },
  {
    name: 'payment-service (ready)',
    url: `http://localhost:${process.env.PAYMENT_SERVICE_PORT || 4008}/health/ready`,
  },
];

let failed = false;

console.log('Checking CleanHome 2.0 Backend Readiness & Database Connectivity...\n');

for (const endpoint of ENDPOINTS) {
  try {
    const response = await fetch(endpoint.url, {
      method: 'GET',
      signal: AbortSignal.timeout(4000),
      headers: { Accept: 'application/json' },
    });
    const payload = await response.json();
    const status = payload?.data?.status ?? 'unknown';
    const db = payload?.data?.database;
    const dbInfo = db
      ? ` | db(${db.schema}): ${db.status} [tables ${db.verifiedTables ?? 0}/${db.expectedTables ?? '?'}, migrations=${db.appliedMigrations ?? 0}]`
      : '';
    if (!response.ok) {
      failed = true;
      console.error(`[FAIL] ${endpoint.name.padEnd(26)} -> HTTP ${response.status}${dbInfo}`);
    } else {
      console.log(
        `[PASS] ${endpoint.name.padEnd(26)} -> HTTP ${response.status} | status: ${status}${dbInfo}`,
      );
    }
  } catch (error) {
    failed = true;
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[DOWN] ${endpoint.name.padEnd(26)} -> ${endpoint.url} (${message})`);
  }
}

if (failed) {
  process.exit(1);
}
