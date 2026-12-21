import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import type {
  ApiErrorEnvelope,
  ApiSuccessEnvelope,
  AuthTokensDto,
  AuthUserDto,
  InventoryItemDto,
  ProductCategoryDto,
  ProductDto,
  ProductOrderDto,
  ProductVariantDto,
  UserAddressDto,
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
} from '../backend/services/inventory-service/src/index.js';
import {
  OrderInventoryClient,
  OrderRepository,
  OrderService,
  createOrderDatabase,
  createOrderServiceApp,
} from '../backend/services/order-service/src/index.js';
import { OrderUpstreamClients } from '../backend/services/order-service/src/clients.js';
import {
  createProductDatabase,
  createProductServiceApp,
} from '../backend/services/product-service/src/index.js';
import {
  createUserDatabase,
  createUserServiceApp,
} from '../backend/services/user-service/src/index.js';

loadMonorepoEnv();

async function requestJson<T>(
  url: string,
  options: {
    method?: string;
    token?: string;
    idempotencyKey?: string;
    body?: unknown;
  } = {},
): Promise<{ status: number; json: T }> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;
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

test('Task 09.1 – Order & Inventory Integration E2E Suite (Saga Reserve, Commit, Release, Idempotency & Reconciliation)', async (t) => {
  const authDb: IsolatedMysqlDatabase = createAuthDatabase();
  const userDb: IsolatedMysqlDatabase = createUserDatabase();
  const productDb: IsolatedMysqlDatabase = createProductDatabase();
  const invDb: IsolatedMysqlDatabase = createInventoryDatabase();
  const orderDb: IsolatedMysqlDatabase = createOrderDatabase();

  const authConfig = readAuthServiceConfig();
  const jwtConfig = readJwtAuthConfig();
  const internalAuthConfig = readInternalServiceAuthConfig();

  const authServer = createAuthServiceApp(authDb, { config: authConfig }).listen(0);
  const authBaseUrl = `http://127.0.0.1:${(authServer.address() as AddressInfo).port}`;

  const userServer = createUserServiceApp(userDb, { jwtConfig }).listen(0);
  const userBaseUrl = `http://127.0.0.1:${(userServer.address() as AddressInfo).port}`;

  const productServer = createProductServiceApp(productDb, { jwtConfig }).listen(0);
  const productBaseUrl = `http://127.0.0.1:${(productServer.address() as AddressInfo).port}`;

  const invServer = createInventoryServiceApp(invDb, { jwtConfig, internalAuthConfig }).listen(0);
  const invBaseUrl = `http://127.0.0.1:${(invServer.address() as AddressInfo).port}`;

  const orderServer = createOrderServiceApp(orderDb, {
    jwtConfig,
    config: {
      userServiceUrl: userBaseUrl,
      productServiceUrl: productBaseUrl,
      inventoryServiceUrl: invBaseUrl,
      enableInventoryIntegration: true,
    },
  }).listen(0);
  const orderBaseUrl = `http://127.0.0.1:${(orderServer.address() as AddressInfo).port}`;

  const gatewayServer = createGatewayApp({
    authServiceUrl: authBaseUrl,
    userServiceUrl: userBaseUrl,
    productServiceUrl: productBaseUrl,
    inventoryServiceUrl: invBaseUrl,
    orderServiceUrl: orderBaseUrl,
    jwt: jwtConfig,
  }).listen(0);
  const gatewayBase = `http://127.0.0.1:${(gatewayServer.address() as AddressInfo).port}/api/v1`;

  const runId = randomUUID().slice(0, 8).toLowerCase();
  const runUpper = runId.toUpperCase();
  const sku = `OI-${runUpper}-1L`;
  const custEmail = `oi.cust.${runId}@cleanhome.test`;
  const adminEmail = `oi.admin.${runId}@cleanhome.test`;
  const createdEmails = [custEmail, adminEmail];
  const createdUserIds: number[] = [];
  const createdProductCatIds: number[] = [];
  const createdProductIds: number[] = [];
  const createdOrderIds: number[] = [];

  let custToken = '';
  let adminToken = '';
  let addrId = 0;
  let productId = 0;
  let variantId = 0;

  try {
    const reg = await requestJson<ApiSuccessEnvelope<{ user: AuthUserDto }>>(
      `${gatewayBase}/auth/register`,
      { method: 'POST', body: { email: custEmail, password: 'CustPass123' } },
    );
    createdUserIds.push(reg.json.data.user.id);

    const roles = await authDb.queryRows<RowDataPacket[]>('SELECT id, code FROM roles');
    const roleMap = new Map(roles.map((r) => [String(r.code), Number(r.id)]));
    const adminHash = await hashPasswordBcrypt('AdminPass123', authConfig.bcryptSaltRounds);
    await authDb.executeMutation(
      `INSERT INTO user_credentials (email, password_hash, password_algo, role_id, account_status)
       VALUES (?, ?, 'bcrypt', ?, 'ACTIVE')`,
      [adminEmail, adminHash, roleMap.get('ADMIN')!],
    );

    const [lCust, lAdmin] = await Promise.all([
      requestJson<ApiSuccessEnvelope<AuthTokensDto>>(`${gatewayBase}/auth/login`, {
        method: 'POST',
        body: { email: custEmail, password: 'CustPass123' },
      }),
      requestJson<ApiSuccessEnvelope<AuthTokensDto>>(`${gatewayBase}/auth/login`, {
        method: 'POST',
        body: { email: adminEmail, password: 'AdminPass123' },
      }),
    ]);
    custToken = lCust.json.data.accessToken;
    adminToken = lAdmin.json.data.accessToken;
    createdUserIds.push(lAdmin.json.data.user.id);

    // Setup address, product, variant, and stock = 10
    const addrRes = await requestJson<ApiSuccessEnvelope<UserAddressDto>>(
      `${gatewayBase}/users/me/addresses`,
      {
        method: 'POST',
        token: custToken,
        body: {
          recipientName: 'Khách Tích Hợp',
          phone: '0907778889',
          province: 'TP.HCM',
          district: 'Quận 1',
          ward: 'Bến Nghé',
          streetAddress: '50 Nguyễn Huệ',
        },
      },
    );
    addrId = addrRes.json.data.id;

    const pCat = await requestJson<ApiSuccessEnvelope<ProductCategoryDto>>(
      `${gatewayBase}/products/categories`,
      {
        method: 'POST',
        token: adminToken,
        body: { code: `OIC-${runUpper}`, slug: `oic-${runId}`, name: `Cat ${runId}` },
      },
    );
    createdProductCatIds.push(pCat.json.data.id);

    const prd = await requestJson<ApiSuccessEnvelope<ProductDto>>(`${gatewayBase}/products`, {
      method: 'POST',
      token: adminToken,
      body: {
        categoryId: pCat.json.data.id,
        sku: `OIP-${runUpper}`,
        slug: `oip-${runId}`,
        name: `Sản phẩm ${runId}`,
        basePrice: '100000.00',
      },
    });
    productId = prd.json.data.id;
    createdProductIds.push(productId);

    const vRes = await requestJson<ApiSuccessEnvelope<ProductVariantDto>>(
      `${gatewayBase}/products/${productId}/variants`,
      {
        method: 'POST',
        token: adminToken,
        body: { sku, variantName: 'Chai 1L', price: '120000.00' },
      },
    );
    variantId = vRes.json.data.id;

    await requestJson<ApiSuccessEnvelope<InventoryItemDto>>(`${gatewayBase}/inventory/stock-in`, {
      method: 'POST',
      token: adminToken,
      body: { sku, quantity: 10, productId, variantId },
    });

    await t.test(
      '1. Creating PRODUCT_ORDER reserves stock & rejects insufficient stock',
      async () => {
        const failRes = await requestJson<ApiErrorEnvelope>(`${gatewayBase}/orders/products`, {
          method: 'POST',
          token: custToken,
          idempotencyKey: `oi-over-${runId}`,
          body: { addressId: addrId, items: [{ productId, variantId, quantity: 99 }] },
        });
        assert.equal(failRes.status, 409);

        const okRes = await requestJson<ApiSuccessEnvelope<ProductOrderDto>>(
          `${gatewayBase}/orders/products`,
          {
            method: 'POST',
            token: custToken,
            idempotencyKey: `oi-ok1-${runId}`,
            body: { addressId: addrId, items: [{ productId, variantId, quantity: 4 }] },
          },
        );
        assert.equal(okRes.status, 201);
        const orderId = okRes.json.data.id;
        createdOrderIds.push(orderId);

        const stockAfter = await requestJson<ApiSuccessEnvelope<InventoryItemDto>>(
          `${gatewayBase}/inventory/${sku}`,
          { token: adminToken },
        );
        assert.equal(stockAfter.json.data.quantityOnHand, 10);
        assert.equal(stockAfter.json.data.quantityReserved, 4);
        assert.equal(stockAfter.json.data.availableQuantity, 6);

        // Idempotent replay does NOT reserve again
        const replay = await requestJson<ApiSuccessEnvelope<ProductOrderDto>>(
          `${gatewayBase}/orders/products`,
          {
            method: 'POST',
            token: custToken,
            idempotencyKey: `oi-ok1-${runId}`,
            body: { addressId: addrId, items: [{ productId, variantId, quantity: 4 }] },
          },
        );
        assert.equal(replay.status, 200);
        assert.equal(replay.json.data.id, orderId);

        const stockReplay = await requestJson<ApiSuccessEnvelope<InventoryItemDto>>(
          `${gatewayBase}/inventory/${sku}`,
          { token: adminToken },
        );
        assert.equal(stockReplay.json.data.quantityReserved, 4);

        // ADMIN confirms order -> commits reservation (on_hand 10 -> 6, reserved 4 -> 0)
        const confirmRes = await requestJson<ApiSuccessEnvelope<ProductOrderDto>>(
          `${gatewayBase}/orders/admin/products/${orderId}/status`,
          {
            method: 'PATCH',
            token: adminToken,
            body: { status: 'CONFIRMED' },
          },
        );
        assert.equal(confirmRes.status, 200);
        assert.equal(confirmRes.json.data.orderStatus, 'CONFIRMED');

        const stockCommitted = await requestJson<ApiSuccessEnvelope<InventoryItemDto>>(
          `${gatewayBase}/inventory/${sku}`,
          { token: adminToken },
        );
        assert.equal(stockCommitted.json.data.quantityOnHand, 6);
        assert.equal(stockCommitted.json.data.quantityReserved, 0);

        // Cancelling an order with COMMITTED reservation is rejected (409)
        const cancelCommitted = await requestJson<ApiErrorEnvelope>(
          `${gatewayBase}/orders/products/${orderId}/cancel`,
          {
            method: 'PATCH',
            token: custToken,
            body: { reason: 'Too late' },
          },
        );
        assert.equal(cancelCommitted.status, 409);
      },
    );

    await t.test('2. Cancelling a PENDING PRODUCT_ORDER releases reservation', async () => {
      const okRes = await requestJson<ApiSuccessEnvelope<ProductOrderDto>>(
        `${gatewayBase}/orders/products`,
        {
          method: 'POST',
          token: custToken,
          idempotencyKey: `oi-cancel-${runId}`,
          body: { addressId: addrId, items: [{ productId, variantId, quantity: 3 }] },
        },
      );
      assert.equal(okRes.status, 201);
      const orderId = okRes.json.data.id;
      createdOrderIds.push(orderId);

      const midStock = await requestJson<ApiSuccessEnvelope<InventoryItemDto>>(
        `${gatewayBase}/inventory/${sku}`,
        { token: adminToken },
      );
      assert.equal(midStock.json.data.quantityReserved, 3);

      const cancelRes = await requestJson<ApiSuccessEnvelope<ProductOrderDto>>(
        `${gatewayBase}/orders/products/${orderId}/cancel`,
        { method: 'PATCH', token: custToken, body: { reason: 'Đổi ý' } },
      );
      assert.equal(cancelRes.status, 200);
      assert.equal(cancelRes.json.data.orderStatus, 'CANCELLED');

      const afterStock = await requestJson<ApiSuccessEnvelope<InventoryItemDto>>(
        `${gatewayBase}/inventory/${sku}`,
        { token: adminToken },
      );
      assert.equal(afterStock.json.data.quantityReserved, 0);
      assert.equal(afterStock.json.data.availableQuantity, 6);
    });

    await t.test('3. Reconciliation retries pending RELEASE_RESERVATION tasks', async () => {
      const repo = new OrderRepository(orderDb);
      const invClient = new OrderInventoryClient({
        port: 4005,
        userServiceUrl: userBaseUrl,
        catalogServiceUrl: 'http://127.0.0.1:1',
        productServiceUrl: productBaseUrl,
        inventoryServiceUrl: invBaseUrl,
        enableInventoryIntegration: true,
      });
      const reserved = await invClient.reserveStock({
        sku,
        quantity: 2,
        productOrderId: 8888,
        productOrderCode: `PDO-REC-${runId}`,
        customerId: createdUserIds[0],
        idempotencyKey: `rec-${runId}`,
      });

      await repo.recordIntegrationTask({
        taskType: 'RELEASE_RESERVATION',
        productOrderId: null,
        reservationId: reserved.id,
        reason: 'Reconciliation test release',
        lastError: 'Simulated timeout',
      });

      const orderService = new OrderService(
        repo,
        new OrderUpstreamClients({
          port: 4005,
          userServiceUrl: userBaseUrl,
          catalogServiceUrl: 'http://127.0.0.1:1',
          productServiceUrl: productBaseUrl,
          inventoryServiceUrl: invBaseUrl,
          enableInventoryIntegration: true,
        }),
        invClient,
      );

      const recResult = await orderService.reconcilePendingIntegrationTasks();
      assert.ok(recResult.completed >= 1);

      const finalStock = await requestJson<ApiSuccessEnvelope<InventoryItemDto>>(
        `${gatewayBase}/inventory/${sku}`,
        { token: adminToken },
      );
      assert.equal(finalStock.json.data.quantityReserved, 0);
    });
  } finally {
    await orderDb.executeMutation(
      "DELETE FROM order_integration_tasks WHERE reason = 'Reconciliation test release'",
    );
    if (createdOrderIds.length > 0) {
      const ph = createdOrderIds.map(() => '?').join(', ');
      await orderDb.executeMutation(
        `DELETE FROM product_orders WHERE id IN (${ph})`,
        createdOrderIds,
      );
    }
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
    if (createdProductIds.length > 0) {
      const ph = createdProductIds.map(() => '?').join(', ');
      await productDb.executeMutation(
        `DELETE FROM products WHERE id IN (${ph})`,
        createdProductIds,
      );
    }
    for (const cid of createdProductCatIds) {
      await productDb.executeMutation('DELETE FROM product_categories WHERE id = ?', [cid]);
    }
    if (createdUserIds.length > 0) {
      const ph = createdUserIds.map(() => '?').join(', ');
      await userDb.executeMutation(`DELETE FROM users WHERE id IN (${ph})`, createdUserIds);
    }
    for (const email of createdEmails) {
      await authDb.executeMutation('DELETE FROM login_attempts WHERE identifier_hash = ?', [
        sha256Hex(email),
      ]);
      await authDb.executeMutation('DELETE FROM user_credentials WHERE email = ?', [email]);
    }

    await Promise.all([
      closeHttpServer(gatewayServer),
      closeHttpServer(orderServer),
      closeHttpServer(invServer),
      closeHttpServer(productServer),
      closeHttpServer(userServer),
      closeHttpServer(authServer),
    ]);
    await Promise.all([
      orderDb.close(),
      invDb.close(),
      productDb.close(),
      userDb.close(),
      authDb.close(),
    ]);
  }
});
