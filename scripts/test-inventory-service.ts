import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import type {
  ApiErrorEnvelope,
  ApiSuccessEnvelope,
  AuthTokensDto,
  InventoryItemDto,
  InventoryMovementDto,
  InventoryReservationDto,
} from '@cleanhome/contracts';
import {
  type IsolatedMysqlDatabase,
  type RowDataPacket,
  loadMonorepoEnv,
  readJwtAuthConfig,
} from '@cleanhome/shared';
import { createGatewayApp } from '../backend/api-gateway/src/index.js';
import {
  createAuthDatabase,
  createAuthServiceApp,
  hashPasswordBcrypt,
  readAuthServiceConfig,
  sha256Hex,
} from '../backend/services/auth-service/src/index.js';
import {
  createInventoryDatabase,
  createInventoryServiceApp,
  readInternalServiceAuthConfig,
  signInternalServiceToken,
} from '../backend/services/inventory-service/src/index.js';

loadMonorepoEnv();

async function requestJson<T>(
  url: string,
  options: {
    method?: string;
    token?: string;
    internalToken?: string;
    body?: unknown;
  } = {},
): Promise<{ status: number; json: T }> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.internalToken) {
    headers['X-Internal-Service-Token'] = options.internalToken;
  }
  const res = await fetch(url, {
    method: options.method ?? 'GET',
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const json = (await res.json()) as T;
  return { status: res.status, json };
}

function closeHttpServer(server: Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}

test('Inventory Service & API Gateway E2E Suite (Stock In/Out/Adjust, Reservations, Concurrency, Expiry, Commit/Release, History & RBAC)', async (t) => {
  const authDb: IsolatedMysqlDatabase = createAuthDatabase();
  const invDb: IsolatedMysqlDatabase = createInventoryDatabase();

  const authConfig = readAuthServiceConfig();
  const jwtConfig = readJwtAuthConfig();
  const internalAuthConfig = readInternalServiceAuthConfig();

  const authServer = createAuthServiceApp(authDb, { config: authConfig }).listen(0);
  const authBaseUrl = `http://127.0.0.1:${(authServer.address() as AddressInfo).port}`;

  const invServer = createInventoryServiceApp(invDb, { jwtConfig, internalAuthConfig }).listen(0);
  const invBaseUrl = `http://127.0.0.1:${(invServer.address() as AddressInfo).port}`;

  const gatewayServer = createGatewayApp({
    authServiceUrl: authBaseUrl,
    inventoryServiceUrl: invBaseUrl,
    jwt: jwtConfig,
  }).listen(0);
  const gatewayBase = `http://127.0.0.1:${(gatewayServer.address() as AddressInfo).port}/api/v1`;

  const runId = randomUUID().slice(0, 8).toLowerCase();
  const sku = `INV-TEST-${runId.toUpperCase()}`;
  const custEmail = `inv.cust.${runId}@cleanhome.test`;
  const staffEmail = `inv.staff.${runId}@cleanhome.test`;
  const adminEmail = `inv.admin.${runId}@cleanhome.test`;
  const createdEmails = [custEmail, staffEmail, adminEmail];

  let custToken = '';
  let staffToken = '';
  let adminToken = '';
  const internalToken = signInternalServiceToken('order-service', internalAuthConfig);

  try {
    const roles = await authDb.queryRows<RowDataPacket[]>('SELECT id, code FROM roles');
    const roleMap = new Map(roles.map((r) => [String(r.code), Number(r.id)]));
    const custHash = await hashPasswordBcrypt('CustPass123', authConfig.bcryptSaltRounds);
    const staffHash = await hashPasswordBcrypt('StaffPass123', authConfig.bcryptSaltRounds);
    const adminHash = await hashPasswordBcrypt('AdminPass123', authConfig.bcryptSaltRounds);
    await authDb.executeMutation(
      `INSERT INTO user_credentials (email, password_hash, password_algo, role_id, account_status)
       VALUES (?, ?, 'bcrypt', ?, 'ACTIVE'),
              (?, ?, 'bcrypt', ?, 'ACTIVE'),
              (?, ?, 'bcrypt', ?, 'ACTIVE')`,
      [
        custEmail,
        custHash,
        roleMap.get('CUSTOMER')!,
        staffEmail,
        staffHash,
        roleMap.get('STAFF')!,
        adminEmail,
        adminHash,
        roleMap.get('ADMIN')!,
      ],
    );

    const [lCust, lStaff, lAdmin] = await Promise.all([
      requestJson<ApiSuccessEnvelope<AuthTokensDto>>(`${gatewayBase}/auth/login`, {
        method: 'POST',
        body: { email: custEmail, password: 'CustPass123' },
      }),
      requestJson<ApiSuccessEnvelope<AuthTokensDto>>(`${gatewayBase}/auth/login`, {
        method: 'POST',
        body: { email: staffEmail, password: 'StaffPass123' },
      }),
      requestJson<ApiSuccessEnvelope<AuthTokensDto>>(`${gatewayBase}/auth/login`, {
        method: 'POST',
        body: { email: adminEmail, password: 'AdminPass123' },
      }),
    ]);
    custToken = lCust.json.data.accessToken;
    staffToken = lStaff.json.data.accessToken;
    adminToken = lAdmin.json.data.accessToken;

    await t.test(
      '1. RBAC: CUSTOMER/STAFF blocked from inventory; external clients blocked from internal endpoints',
      async () => {
        const custRes = await requestJson<ApiErrorEnvelope>(`${gatewayBase}/inventory`, {
          token: custToken,
        });
        assert.equal(custRes.status, 403);

        const staffRes = await requestJson<ApiErrorEnvelope>(`${gatewayBase}/inventory/stock-in`, {
          method: 'POST',
          token: staffToken,
          body: { sku, quantity: 10 },
        });
        assert.equal(staffRes.status, 403);

        // Gateway blocks /internal/* even for ADMIN
        const gwInternal = await requestJson<ApiErrorEnvelope>(
          `${gatewayBase}/inventory/internal/reservations`,
          {
            method: 'POST',
            token: adminToken,
            body: { sku, quantity: 1, productOrderId: 1, idempotencyKey: 'hack' },
          },
        );
        assert.equal(gwInternal.status, 403);
        assert.equal(gwInternal.json.error.code, 'FORBIDDEN_INTERNAL_ENDPOINT');

        // Direct Inventory Service rejects end-user ADMIN JWT on /internal/*
        const directAdmin = await requestJson<ApiErrorEnvelope>(
          `${invBaseUrl}/api/v1/inventory/internal/reservations`,
          {
            method: 'POST',
            token: adminToken,
            body: { sku, quantity: 1, productOrderId: 1, idempotencyKey: 'hack' },
          },
        );
        assert.equal(directAdmin.status, 403);
        assert.equal(directAdmin.json.error.code, 'FORBIDDEN_INTERNAL_ENDPOINT');
      },
    );

    await t.test(
      '2. ADMIN stock-in, stock-out, adjustment, minimum-stock, low-stock & negative stock guard',
      async () => {
        const inRes = await requestJson<ApiSuccessEnvelope<InventoryItemDto>>(
          `${gatewayBase}/inventory/stock-in`,
          {
            method: 'POST',
            token: adminToken,
            body: { sku, quantity: 20, note: 'Initial load' },
          },
        );
        assert.equal(inRes.status, 200);
        assert.equal(inRes.json.data.quantityOnHand, 20);
        assert.equal(inRes.json.data.availableQuantity, 20);

        const outRes = await requestJson<ApiSuccessEnvelope<InventoryItemDto>>(
          `${gatewayBase}/inventory/stock-out`,
          {
            method: 'POST',
            token: adminToken,
            body: { sku, quantity: 5, note: 'Damaged' },
          },
        );
        assert.equal(outRes.status, 200);
        assert.equal(outRes.json.data.quantityOnHand, 15);

        // Exceeding stock-out rejected
        const overOut = await requestJson<ApiErrorEnvelope>(`${gatewayBase}/inventory/stock-out`, {
          method: 'POST',
          token: adminToken,
          body: { sku, quantity: 999 },
        });
        assert.equal(overOut.status, 409);

        // Adjustment to 10
        const adjRes = await requestJson<ApiSuccessEnvelope<InventoryItemDto>>(
          `${gatewayBase}/inventory/adjustments`,
          {
            method: 'POST',
            token: adminToken,
            body: {
              sku,
              countedOnHandQty: 10,
              reasonCode: 'CYCLE_COUNT',
              reasonNote: 'Kiểm kê định kỳ',
            },
          },
        );
        assert.equal(adjRes.status, 200);
        assert.equal(adjRes.json.data.quantityOnHand, 10);

        // Set minimum stock to 12 -> triggers low-stock
        const minRes = await requestJson<ApiSuccessEnvelope<InventoryItemDto>>(
          `${gatewayBase}/inventory/${sku}/minimum-stock`,
          {
            method: 'PATCH',
            token: adminToken,
            body: { minimumStockLevel: 12 },
          },
        );
        assert.equal(minRes.status, 200);
        assert.equal(minRes.json.data.isLowStock, true);

        const lowStockList = await requestJson<ApiSuccessEnvelope<InventoryItemDto[]>>(
          `${gatewayBase}/inventory/low-stock`,
          { token: adminToken },
        );
        assert.equal(lowStockList.status, 200);
        assert.ok(lowStockList.json.data.some((i) => i.sku === sku));
      },
    );

    let reservation1Id = 0;

    await t.test(
      '3. Internal reservations: idempotency, anti-oversell concurrency, release & commit',
      async () => {
        // Reserve 4 units (available = 10 -> 6)
        const r1 = await requestJson<ApiSuccessEnvelope<InventoryReservationDto>>(
          `${invBaseUrl}/api/v1/inventory/internal/reservations`,
          {
            method: 'POST',
            internalToken,
            body: {
              sku,
              quantity: 4,
              productOrderId: 9001,
              productOrderCode: `PDO-9001-${runId}`,
              customerId: 1,
              idempotencyKey: `res1-${runId}`,
              expiresInSeconds: 600,
            },
          },
        );
        assert.equal(r1.status, 201);
        reservation1Id = r1.json.data.id;
        assert.equal(r1.json.data.status, 'RESERVED');

        // Idempotent replay returns exact same reservation without double-reserving
        const r1Replay = await requestJson<ApiSuccessEnvelope<InventoryReservationDto>>(
          `${invBaseUrl}/api/v1/inventory/internal/reservations`,
          {
            method: 'POST',
            internalToken,
            body: {
              sku,
              quantity: 4,
              productOrderId: 9001,
              productOrderCode: `PDO-9001-${runId}`,
              customerId: 1,
              idempotencyKey: `res1-${runId}`,
              expiresInSeconds: 600,
            },
          },
        );
        assert.equal(r1Replay.status, 201);
        assert.equal(r1Replay.json.data.id, reservation1Id);

        // Concurrent reservations for 4 units each (only 6 available -> at most 1 succeeds, 1 fails)
        const [c1, c2] = await Promise.all([
          requestJson<ApiSuccessEnvelope<InventoryReservationDto> | ApiErrorEnvelope>(
            `${invBaseUrl}/api/v1/inventory/internal/reservations`,
            {
              method: 'POST',
              internalToken,
              body: {
                sku,
                quantity: 4,
                productOrderId: 9002,
                productOrderCode: `PDO-9002-${runId}`,
                customerId: 2,
                idempotencyKey: `conc1-${runId}`,
              },
            },
          ),
          requestJson<ApiSuccessEnvelope<InventoryReservationDto> | ApiErrorEnvelope>(
            `${invBaseUrl}/api/v1/inventory/internal/reservations`,
            {
              method: 'POST',
              internalToken,
              body: {
                sku,
                quantity: 4,
                productOrderId: 9003,
                productOrderCode: `PDO-9003-${runId}`,
                customerId: 3,
                idempotencyKey: `conc2-${runId}`,
              },
            },
          ),
        ]);
        const okCount = [c1, c2].filter((r) => r.status === 201).length;
        const failCount = [c1, c2].filter((r) => r.status === 409).length;
        assert.equal(okCount, 1);
        assert.equal(failCount, 1);

        // Commit reservation 1 -> status COMMITTED, on_hand 10 -> 6, reserved 8 -> 4
        const commitRes = await requestJson<ApiSuccessEnvelope<InventoryReservationDto>>(
          `${invBaseUrl}/api/v1/inventory/internal/reservations/${reservation1Id}/commit`,
          { method: 'POST', internalToken },
        );
        assert.equal(commitRes.status, 200);
        assert.equal(commitRes.json.data.status, 'COMMITTED');

        // Releasing already COMMITTED reservation is rejected with 409
        const releaseCommitted = await requestJson<ApiErrorEnvelope>(
          `${invBaseUrl}/api/v1/inventory/internal/reservations/${reservation1Id}/release`,
          { method: 'POST', internalToken },
        );
        assert.equal(releaseCommitted.status, 409);

        // Release the concurrent reservation that succeeded
        const winner = c1.status === 201 ? c1 : c2;
        const winnerId = (winner.json as ApiSuccessEnvelope<InventoryReservationDto>).data.id;
        const relRes = await requestJson<ApiSuccessEnvelope<InventoryReservationDto>>(
          `${invBaseUrl}/api/v1/inventory/internal/reservations/${winnerId}/release`,
          { method: 'POST', internalToken, body: { reason: 'Order cancelled' } },
        );
        assert.equal(relRes.status, 200);
        assert.equal(relRes.json.data.status, 'RELEASED');

        // Check history
        const histRes = await requestJson<ApiSuccessEnvelope<InventoryMovementDto[]>>(
          `${gatewayBase}/inventory/${sku}/history`,
          { token: adminToken },
        );
        assert.equal(histRes.status, 200);
        assert.ok(histRes.json.data.length >= 6);
      },
    );

    await t.test(
      '4. Expired reservations are auto-released (EXPIRED) and restore availability',
      async () => {
        const before = await requestJson<ApiSuccessEnvelope<InventoryItemDto>>(
          `${gatewayBase}/inventory/${sku}`,
          { token: adminToken },
        );
        const reservedBefore = before.json.data.quantityReserved;

        const r = await requestJson<ApiSuccessEnvelope<InventoryReservationDto>>(
          `${invBaseUrl}/api/v1/inventory/internal/reservations`,
          {
            method: 'POST',
            internalToken,
            body: {
              sku,
              quantity: 1,
              productOrderId: 9100,
              productOrderCode: `PDO-9100-${runId}`,
              customerId: 5,
              idempotencyKey: `exp-${runId}`,
            },
          },
        );
        assert.equal(r.status, 201);
        await invDb.executeMutation('UPDATE stock_reservations SET expires_at = ? WHERE id = ?', [
          new Date(Date.now() - 60_000),
          r.json.data.id,
        ]);

        const list = await requestJson<ApiSuccessEnvelope<InventoryReservationDto[]>>(
          `${invBaseUrl}/api/v1/inventory/internal/reservations/9100`,
          { internalToken },
        );
        assert.equal(list.status, 200);
        assert.equal(list.json.data[0].status, 'EXPIRED');

        const after = await requestJson<ApiSuccessEnvelope<InventoryItemDto>>(
          `${gatewayBase}/inventory/${sku}`,
          { token: adminToken },
        );
        assert.equal(after.json.data.quantityReserved, reservedBefore);

        // Committing an EXPIRED reservation is rejected
        const commitExpired = await requestJson<ApiErrorEnvelope>(
          `${invBaseUrl}/api/v1/inventory/internal/reservations/${r.json.data.id}/commit`,
          { method: 'POST', internalToken },
        );
        assert.equal(commitExpired.status, 409);
      },
    );

    await t.test(
      '4. Expired reservations are auto-released (EXPIRED) and restore availability',
      async () => {
        const before = await requestJson<ApiSuccessEnvelope<InventoryItemDto>>(
          `${gatewayBase}/inventory/${sku}`,
          { token: adminToken },
        );
        const reservedBefore = before.json.data.quantityReserved;

        const r = await requestJson<ApiSuccessEnvelope<InventoryReservationDto>>(
          `${invBaseUrl}/api/v1/inventory/internal/reservations`,
          {
            method: 'POST',
            internalToken,
            body: {
              sku,
              quantity: 1,
              productOrderId: 9100,
              productOrderCode: `PDO-9100-${runId}`,
              customerId: 5,
              idempotencyKey: `exp-${runId}`,
            },
          },
        );
        assert.equal(r.status, 201);
        await invDb.executeMutation('UPDATE stock_reservations SET expires_at = ? WHERE id = ?', [
          new Date(Date.now() - 60_000),
          r.json.data.id,
        ]);

        const list = await requestJson<ApiSuccessEnvelope<InventoryReservationDto[]>>(
          `${invBaseUrl}/api/v1/inventory/internal/reservations/9100`,
          { internalToken },
        );
        assert.equal(list.status, 200);
        assert.equal(list.json.data[0].status, 'EXPIRED');

        const after = await requestJson<ApiSuccessEnvelope<InventoryItemDto>>(
          `${gatewayBase}/inventory/${sku}`,
          { token: adminToken },
        );
        assert.equal(after.json.data.quantityReserved, reservedBefore);

        // Committing an EXPIRED reservation is rejected
        const commitExpired = await requestJson<ApiErrorEnvelope>(
          `${invBaseUrl}/api/v1/inventory/internal/reservations/${r.json.data.id}/commit`,
          { method: 'POST', internalToken },
        );
        assert.equal(commitExpired.status, 409);
      },
    );
  } finally {
    const itemRows = await invDb.queryRows<RowDataPacket[]>(
      'SELECT id FROM inventory_items WHERE sku = ?',
      [sku],
    );
    if (itemRows.length > 0) {
      const itemId = Number(itemRows[0].id);
      const txRows = await invDb.queryRows<RowDataPacket[]>(
        'SELECT DISTINCT inventory_transaction_id AS id FROM stock_movements WHERE inventory_item_id = ?',
        [itemId],
      );
      await invDb.executeMutation('DELETE FROM stock_reservations WHERE inventory_item_id = ?', [
        itemId,
      ]);
      await invDb.executeMutation('DELETE FROM stock_adjustments WHERE inventory_item_id = ?', [
        itemId,
      ]);
      await invDb.executeMutation('DELETE FROM stock_movements WHERE inventory_item_id = ?', [
        itemId,
      ]);
      for (const tx of txRows) {
        await invDb.executeMutation('DELETE FROM inventory_transactions WHERE id = ?', [
          Number(tx.id),
        ]);
      }
      await invDb.executeMutation('DELETE FROM inventory_items WHERE id = ?', [itemId]);
    }

    for (const email of createdEmails) {
      await authDb.executeMutation('DELETE FROM login_attempts WHERE identifier_hash = ?', [
        sha256Hex(email),
      ]);
      await authDb.executeMutation('DELETE FROM user_credentials WHERE email = ?', [email]);
    }

    await Promise.all([
      closeHttpServer(gatewayServer),
      closeHttpServer(invServer),
      closeHttpServer(authServer),
    ]);
    await Promise.all([invDb.close(), authDb.close()]);
  }
});
