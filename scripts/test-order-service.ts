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
  CatalogCategoryDto,
  CatalogOptionDto,
  CatalogPackageDto,
  CatalogServiceDto,
  ProductCategoryDto,
  ProductDto,
  ProductOrderDto,
  ProductVariantDto,
  ServiceOrderDto,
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
  createCatalogDatabase,
  createCatalogServiceApp,
} from '../backend/services/catalog-service/src/index.js';
import {
  createOrderDatabase,
  createOrderServiceApp,
} from '../backend/services/order-service/src/index.js';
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
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  }
  const method = options.method ?? 'GET';
  const res = await fetch(url, {
    method,
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const json = (await res.json()) as T;
  return { status: res.status, json };
}

function closeHttpServer(server: Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}

test('Order Service & API Gateway E2E Suite (Service Orders, Product Orders, Idempotency, Snapshots, Address Verification, RBAC & Transitions)', async (t) => {
  const authDb: IsolatedMysqlDatabase = createAuthDatabase();
  const userDb: IsolatedMysqlDatabase = createUserDatabase();
  const catalogDb: IsolatedMysqlDatabase = createCatalogDatabase();
  const productDb: IsolatedMysqlDatabase = createProductDatabase();
  const orderDb: IsolatedMysqlDatabase = createOrderDatabase();

  const authConfig = readAuthServiceConfig();
  const jwtConfig = readJwtAuthConfig();

  const authServer = createAuthServiceApp(authDb, { config: authConfig }).listen(0);
  const authBaseUrl = `http://127.0.0.1:${(authServer.address() as AddressInfo).port}`;

  const userServer = createUserServiceApp(userDb, { jwtConfig }).listen(0);
  const userBaseUrl = `http://127.0.0.1:${(userServer.address() as AddressInfo).port}`;

  const catalogServer = createCatalogServiceApp(catalogDb, { jwtConfig }).listen(0);
  const catalogBaseUrl = `http://127.0.0.1:${(catalogServer.address() as AddressInfo).port}`;

  const productServer = createProductServiceApp(productDb, { jwtConfig }).listen(0);
  const productBaseUrl = `http://127.0.0.1:${(productServer.address() as AddressInfo).port}`;

  const orderServer = createOrderServiceApp(orderDb, {
    jwtConfig,
    config: {
      userServiceUrl: userBaseUrl,
      catalogServiceUrl: catalogBaseUrl,
      productServiceUrl: productBaseUrl,
      enableInventoryIntegration: false,
    },
  }).listen(0);
  const orderBaseUrl = `http://127.0.0.1:${(orderServer.address() as AddressInfo).port}`;

  const gatewayServer = createGatewayApp({
    authServiceUrl: authBaseUrl,
    userServiceUrl: userBaseUrl,
    catalogServiceUrl: catalogBaseUrl,
    productServiceUrl: productBaseUrl,
    orderServiceUrl: orderBaseUrl,
    jwt: jwtConfig,
  }).listen(0);
  const gatewayPort = (gatewayServer.address() as AddressInfo).port;
  const gatewayBase = `http://127.0.0.1:${gatewayPort}/api/v1`;

  const runId = randomUUID().slice(0, 8).toLowerCase();
  const runUpper = runId.toUpperCase();
  const custAEmail = `ord.custa.${runId}@cleanhome.test`;
  const custBEmail = `ord.custb.${runId}@cleanhome.test`;
  const staffEmail = `ord.staff.${runId}@cleanhome.test`;
  const adminEmail = `ord.admin.${runId}@cleanhome.test`;
  const createdEmails = [custAEmail, custBEmail, staffEmail, adminEmail];
  const createdUserIds: number[] = [];
  const createdCatalogCatIds: number[] = [];
  const createdCatalogSvcIds: number[] = [];
  const createdProductCatIds: number[] = [];
  const createdProductIds: number[] = [];
  const createdServiceOrderIds: number[] = [];
  const createdProductOrderIds: number[] = [];

  let custAId = 0;
  let staffId = 0;
  let custAToken = '';
  let custBToken = '';
  let staffToken = '';
  let adminToken = '';

  let addrAId = 0;
  let addrBId = 0;
  let serviceId = 0;
  let packageId = 0;
  let optionId = 0;
  let productId = 0;
  let variantId = 0;

  try {
    // 1. Provision accounts
    const regA = await requestJson<ApiSuccessEnvelope<{ user: AuthUserDto }>>(
      `${gatewayBase}/auth/register`,
      { method: 'POST', body: { email: custAEmail, password: 'CustAPass123' } },
    );
    const regB = await requestJson<ApiSuccessEnvelope<{ user: AuthUserDto }>>(
      `${gatewayBase}/auth/register`,
      { method: 'POST', body: { email: custBEmail, password: 'CustBPass123' } },
    );
    custAId = regA.json.data.user.id;
    createdUserIds.push(custAId, regB.json.data.user.id);

    const roles = await authDb.queryRows<RowDataPacket[]>('SELECT id, code FROM roles');
    const roleMap = new Map(roles.map((r) => [String(r.code), Number(r.id)]));
    const staffHash = await hashPasswordBcrypt('StaffPass123', authConfig.bcryptSaltRounds);
    const adminHash = await hashPasswordBcrypt('AdminPass123', authConfig.bcryptSaltRounds);
    await authDb.executeMutation(
      `INSERT INTO user_credentials (email, password_hash, password_algo, role_id, account_status)
       VALUES (?, ?, 'bcrypt', ?, 'ACTIVE'), (?, ?, 'bcrypt', ?, 'ACTIVE')`,
      [staffEmail, staffHash, roleMap.get('STAFF')!, adminEmail, adminHash, roleMap.get('ADMIN')!],
    );

    const [loginA, loginB, loginStaff, loginAdmin] = await Promise.all([
      requestJson<ApiSuccessEnvelope<AuthTokensDto>>(`${gatewayBase}/auth/login`, {
        method: 'POST',
        body: { email: custAEmail, password: 'CustAPass123' },
      }),
      requestJson<ApiSuccessEnvelope<AuthTokensDto>>(`${gatewayBase}/auth/login`, {
        method: 'POST',
        body: { email: custBEmail, password: 'CustBPass123' },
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
    custAToken = loginA.json.data.accessToken;
    custBToken = loginB.json.data.accessToken;
    staffToken = loginStaff.json.data.accessToken;
    staffId = loginStaff.json.data.user.id;
    adminToken = loginAdmin.json.data.accessToken;
    createdUserIds.push(staffId, loginAdmin.json.data.user.id);

    // 2. Create addresses for Customer A & Customer B
    const createAddrA = await requestJson<ApiSuccessEnvelope<UserAddressDto>>(
      `${gatewayBase}/users/me/addresses`,
      {
        method: 'POST',
        token: custAToken,
        body: {
          recipientName: 'Khách A',
          phone: '0901112223',
          province: 'TP. Hồ Chí Minh',
          district: 'Quận 1',
          ward: 'Phường Bến Nghé',
          streetAddress: '10 Đồng Khởi',
        },
      },
    );
    addrAId = createAddrA.json.data.id;

    const createAddrB = await requestJson<ApiSuccessEnvelope<UserAddressDto>>(
      `${gatewayBase}/users/me/addresses`,
      {
        method: 'POST',
        token: custBToken,
        body: {
          recipientName: 'Khách B',
          phone: '0904445556',
          province: 'Hà Nội',
          district: 'Quận Hoàn Kiếm',
          ward: 'Phường Hàng Trống',
          streetAddress: '20 Lý Thái Tổ',
        },
      },
    );
    addrBId = createAddrB.json.data.id;

    // 3. Create Catalog service + package + option
    const catCat = await requestJson<ApiSuccessEnvelope<CatalogCategoryDto>>(
      `${gatewayBase}/catalog/categories`,
      {
        method: 'POST',
        token: adminToken,
        body: { code: `OCAT-${runUpper}`, slug: `ocat-${runId}`, name: `Dọn nhà ${runId}` },
      },
    );
    createdCatalogCatIds.push(catCat.json.data.id);

    const catSvc = await requestJson<ApiSuccessEnvelope<CatalogServiceDto>>(
      `${gatewayBase}/catalog/services`,
      {
        method: 'POST',
        token: adminToken,
        body: {
          categoryId: catCat.json.data.id,
          code: `OSVC-${runUpper}`,
          slug: `osvc-${runId}`,
          name: `Dọn căn hộ ${runId}`,
          unitLabel: 'gói',
          basePrice: '300000.00',
          baseDurationMinutes: 120,
        },
      },
    );
    serviceId = catSvc.json.data.id;
    createdCatalogSvcIds.push(serviceId);

    const pkgRes = await requestJson<ApiSuccessEnvelope<CatalogPackageDto>>(
      `${gatewayBase}/catalog/services/${serviceId}/packages`,
      {
        method: 'POST',
        token: adminToken,
        body: {
          code: `OPKG-${runUpper}`,
          name: 'Gói Chuyên Sâu',
          price: '500000.00',
          durationMinutes: 180,
        },
      },
    );
    packageId = pkgRes.json.data.id;

    const optRes = await requestJson<ApiSuccessEnvelope<CatalogOptionDto>>(
      `${gatewayBase}/catalog/services/${serviceId}/options`,
      {
        method: 'POST',
        token: adminToken,
        body: {
          code: `OOPT-${runUpper}`,
          name: 'Khử khuẩn hơi nước',
          optionType: 'ADDON',
          price: '120000.00',
          durationMinutes: 30,
        },
      },
    );
    optionId = optRes.json.data.id;

    // 4. Create Product + Variant
    const prdCat = await requestJson<ApiSuccessEnvelope<ProductCategoryDto>>(
      `${gatewayBase}/products/categories`,
      {
        method: 'POST',
        token: adminToken,
        body: { code: `OPCAT-${runUpper}`, slug: `opcat-${runId}`, name: `Hóa chất ${runId}` },
      },
    );
    createdProductCatIds.push(prdCat.json.data.id);

    const prdRes = await requestJson<ApiSuccessEnvelope<ProductDto>>(`${gatewayBase}/products`, {
      method: 'POST',
      token: adminToken,
      body: {
        categoryId: prdCat.json.data.id,
        sku: `OPRD-${runUpper}`,
        slug: `oprd-${runId}`,
        name: `Nước lau kính ${runId}`,
        basePrice: '80000.00',
      },
    });
    productId = prdRes.json.data.id;
    createdProductIds.push(productId);

    const varRes = await requestJson<ApiSuccessEnvelope<ProductVariantDto>>(
      `${gatewayBase}/products/${productId}/variants`,
      {
        method: 'POST',
        token: adminToken,
        body: {
          sku: `OVAR-${runUpper}-1L`,
          variantName: 'Chai 1L',
          price: '110000.00',
        },
      },
    );
    variantId = varRes.json.data.id;

    let serviceOrderId = 0;
    let productOrderId = 0;

    await t.test('1. Reject client-supplied price/total fields and unowned addresses', async () => {
      const spoofPrice = await requestJson<ApiErrorEnvelope>(`${gatewayBase}/orders/services`, {
        method: 'POST',
        token: custAToken,
        idempotencyKey: `spoof-svc-${runId}`,
        body: {
          serviceId,
          addressId: addrAId,
          scheduledDate: '2027-05-10',
          timeSlot: '09:00-11:00',
          totalAmount: 1, // Rejected
        },
      });
      assert.equal(spoofPrice.status, 400);
      assert.equal(spoofPrice.json.error.code, 'VALIDATION_ERROR');

      const wrongAddr = await requestJson<ApiErrorEnvelope>(`${gatewayBase}/orders/services`, {
        method: 'POST',
        token: custAToken,
        idempotencyKey: `addr-svc-${runId}`,
        body: {
          serviceId,
          addressId: addrBId, // Belongs to Customer B!
          scheduledDate: '2027-05-10',
          timeSlot: '09:00-11:00',
        },
      });
      assert.equal(wrongAddr.status, 404);
      assert.equal(wrongAddr.json.error.code, 'ADDRESS_NOT_FOUND');

      const missingIdem = await requestJson<ApiErrorEnvelope>(`${gatewayBase}/orders/products`, {
        method: 'POST',
        token: custAToken,
        body: {
          addressId: addrAId,
          items: [{ productId, variantId, quantity: 2 }],
        },
      });
      assert.equal(missingIdem.status, 400);
    });

    await t.test(
      '2. Create SERVICE_ORDER & verify Idempotency-Key + server-computed price + snapshots',
      async () => {
        const idemKey = `svc-create-${runId}`;
        const createRes = await requestJson<ApiSuccessEnvelope<ServiceOrderDto>>(
          `${gatewayBase}/orders/services`,
          {
            method: 'POST',
            token: custAToken,
            idempotencyKey: idemKey,
            body: {
              serviceId,
              packageId,
              optionIds: [optionId],
              addressId: addrAId,
              scheduledDate: '2027-05-10',
              timeSlot: '09:00-12:30',
              paymentMethod: 'CASH',
              customerNote: 'Mang theo thang nhỏ',
            },
          },
        );
        assert.equal(createRes.status, 201);
        serviceOrderId = createRes.json.data.id;
        createdServiceOrderIds.push(serviceOrderId);

        // 500,000 (package) + 120,000 (option) = 620,000.00; duration = 180 + 30 = 210 mins
        assert.equal(createRes.json.data.totalAmount, '620000.00');
        assert.equal(createRes.json.data.estimatedDurationMinutes, 210);
        assert.equal(createRes.json.data.orderStatus, 'PENDING');
        assert.equal(createRes.json.data.paymentStatus, 'UNPAID');
        assert.equal(createRes.json.data.items.length, 2);
        assert.equal(createRes.json.data.address?.contactName, 'Khách A');

        // Replay with same Idempotency-Key -> returns 200 & exact same order ID
        const replayRes = await requestJson<ApiSuccessEnvelope<ServiceOrderDto>>(
          `${gatewayBase}/orders/services`,
          {
            method: 'POST',
            token: custAToken,
            idempotencyKey: idemKey,
            body: {
              serviceId,
              packageId,
              optionIds: [optionId],
              addressId: addrAId,
              scheduledDate: '2027-05-10',
              timeSlot: '09:00-12:30',
            },
          },
        );
        assert.equal(replayRes.status, 200);
        assert.equal(replayRes.json.data.id, serviceOrderId);
        assert.equal(replayRes.json.meta?.idempotentReplay, true);
      },
    );

    await t.test(
      '3. Create PRODUCT_ORDER & verify Idempotency-Key + server-computed price + snapshots',
      async () => {
        const idemKey = `prd-create-${runId}`;
        const createRes = await requestJson<ApiSuccessEnvelope<ProductOrderDto>>(
          `${gatewayBase}/orders/products`,
          {
            method: 'POST',
            token: custAToken,
            idempotencyKey: idemKey,
            body: {
              addressId: addrAId,
              paymentMethod: 'VNPAY',
              items: [{ productId, variantId, quantity: 3 }],
              customerNote: 'Giao giờ hành chính',
            },
          },
        );
        assert.equal(createRes.status, 201);
        productOrderId = createRes.json.data.id;
        createdProductOrderIds.push(productOrderId);

        // 110,000 * 3 = 330,000.00
        assert.equal(createRes.json.data.totalAmount, '330000.00');
        assert.equal(createRes.json.data.orderStatus, 'PENDING');
        assert.equal(createRes.json.data.items[0].skuSnapshot, `OVAR-${runUpper}-1L`);
        assert.equal(createRes.json.data.address?.recipientName, 'Khách A');

        const replayRes = await requestJson<ApiSuccessEnvelope<ProductOrderDto>>(
          `${gatewayBase}/orders/products`,
          {
            method: 'POST',
            token: custAToken,
            idempotencyKey: idemKey,
            body: {
              addressId: addrAId,
              items: [{ productId, variantId, quantity: 3 }],
            },
          },
        );
        assert.equal(replayRes.status, 200);
        assert.equal(replayRes.json.data.id, productOrderId);
      },
    );

    await t.test(
      '4. Snapshot immutability: changing Catalog/Product prices does NOT change existing order totals',
      async () => {
        await requestJson(`${gatewayBase}/catalog/packages/${packageId}`, {
          method: 'PATCH',
          token: adminToken,
          body: { price: '999000.00' },
        });
        await requestJson(`${gatewayBase}/products/variants/${variantId}`, {
          method: 'PATCH',
          token: adminToken,
          body: { price: '450000.00' },
        });

        const svcOrder = await requestJson<ApiSuccessEnvelope<ServiceOrderDto>>(
          `${gatewayBase}/orders/services/${serviceOrderId}`,
          { token: custAToken },
        );
        assert.equal(svcOrder.json.data.totalAmount, '620000.00');

        const prdOrder = await requestJson<ApiSuccessEnvelope<ProductOrderDto>>(
          `${gatewayBase}/orders/products/${productOrderId}`,
          { token: custAToken },
        );
        assert.equal(prdOrder.json.data.totalAmount, '330000.00');
      },
    );

    await t.test(
      '5. Ownership isolation & RBAC (CUSTOMER cannot view others, STAFF cannot view PRODUCT_ORDER)',
      async () => {
        // Customer B cannot view Customer A's orders
        const getSvcB = await requestJson<ApiErrorEnvelope>(
          `${gatewayBase}/orders/services/${serviceOrderId}`,
          { token: custBToken },
        );
        assert.equal(getSvcB.status, 404);

        const getPrdB = await requestJson<ApiErrorEnvelope>(
          `${gatewayBase}/orders/products/${productOrderId}`,
          { token: custBToken },
        );
        assert.equal(getPrdB.status, 404);

        // Customer cannot access Admin or Staff endpoints
        const custToAdmin = await requestJson<ApiErrorEnvelope>(
          `${gatewayBase}/orders/admin/services`,
          { token: custAToken },
        );
        assert.equal(custToAdmin.status, 403);

        const custToStaff = await requestJson<ApiErrorEnvelope>(
          `${gatewayBase}/orders/staff/services`,
          { token: custAToken },
        );
        assert.equal(custToStaff.status, 403);

        // STAFF cannot view PRODUCT_ORDER
        const staffToPrd = await requestJson<ApiErrorEnvelope>(`${gatewayBase}/orders/products`, {
          token: staffToken,
        });
        assert.equal(staffToPrd.status, 403);

        const staffToAdminPrd = await requestJson<ApiErrorEnvelope>(
          `${gatewayBase}/orders/admin/products`,
          { token: staffToken },
        );
        assert.equal(staffToAdminPrd.status, 403);

        // STAFF sees only assigned service orders
        const staffEmpty = await requestJson<ApiSuccessEnvelope<ServiceOrderDto[]>>(
          `${gatewayBase}/orders/staff/services`,
          { token: staffToken },
        );
        assert.equal(staffEmpty.status, 200);
        assert.equal(
          staffEmpty.json.data.some((o) => o.id === serviceOrderId),
          false,
        );

        // Insert assignment fixture to verify STAFF query returns assigned order
        await orderDb.executeMutation(
          `INSERT INTO service_order_assignments (service_order_id, staff_id, assigned_by_user_id, assignment_status)
           VALUES (?, ?, ?, 'ASSIGNED')`,
          [serviceOrderId, staffId, custAId],
        );
        const staffAssigned = await requestJson<ApiSuccessEnvelope<ServiceOrderDto[]>>(
          `${gatewayBase}/orders/staff/services`,
          { token: staffToken },
        );
        assert.equal(staffAssigned.status, 200);
        assert.equal(
          staffAssigned.json.data.some((o) => o.id === serviceOrderId),
          true,
        );
      },
    );

    await t.test(
      '6. State transitions, invalid transition rejection & cancellation rules',
      async () => {
        // Invalid jump PENDING -> COMPLETED rejected
        const badJump = await requestJson<ApiErrorEnvelope>(
          `${gatewayBase}/orders/admin/services/${serviceOrderId}/status`,
          {
            method: 'PATCH',
            token: adminToken,
            body: { status: 'COMPLETED' },
          },
        );
        assert.equal(badJump.status, 400);
        assert.equal(badJump.json.error.code, 'INVALID_ORDER_TRANSITION');

        // Valid ADMIN transitions: PENDING -> CONFIRMED -> ASSIGNED -> IN_PROGRESS
        for (const nextStatus of ['CONFIRMED', 'ASSIGNED', 'IN_PROGRESS']) {
          const res = await requestJson<ApiSuccessEnvelope<ServiceOrderDto>>(
            `${gatewayBase}/orders/admin/services/${serviceOrderId}/status`,
            {
              method: 'PATCH',
              token: adminToken,
              body: { status: nextStatus },
            },
          );
          assert.equal(res.status, 200);
          assert.equal(res.json.data.orderStatus, nextStatus);
        }

        // CUSTOMER cannot cancel IN_PROGRESS order
        const cancelInProgress = await requestJson<ApiErrorEnvelope>(
          `${gatewayBase}/orders/services/${serviceOrderId}/cancel`,
          {
            method: 'PATCH',
            token: custAToken,
            body: { reason: 'Changed mind' },
          },
        );
        assert.equal(cancelInProgress.status, 400);
        assert.equal(cancelInProgress.json.error.code, 'INVALID_ORDER_TRANSITION');

        // CUSTOMER CAN cancel PENDING product order
        const cancelPrd = await requestJson<ApiSuccessEnvelope<ProductOrderDto>>(
          `${gatewayBase}/orders/products/${productOrderId}/cancel`,
          {
            method: 'PATCH',
            token: custAToken,
            body: { reason: 'Đặt nhầm số lượng' },
          },
        );
        assert.equal(cancelPrd.status, 200);
        assert.equal(cancelPrd.json.data.orderStatus, 'CANCELLED');
        assert.ok((cancelPrd.json.data.statusHistory?.length ?? 0) >= 2);

        // ADMIN cannot transition already CANCELLED product order
        const afterCancel = await requestJson<ApiErrorEnvelope>(
          `${gatewayBase}/orders/admin/products/${productOrderId}/status`,
          {
            method: 'PATCH',
            token: adminToken,
            body: { status: 'CONFIRMED' },
          },
        );
        assert.equal(afterCancel.status, 400);
        assert.equal(afterCancel.json.error.code, 'INVALID_ORDER_TRANSITION');
      },
    );
  } finally {
    if (createdServiceOrderIds.length > 0) {
      const ph = createdServiceOrderIds.map(() => '?').join(', ');
      await orderDb.executeMutation(
        `DELETE FROM service_order_assignments WHERE service_order_id IN (${ph})`,
        createdServiceOrderIds,
      );
      await orderDb.executeMutation(
        `DELETE FROM service_orders WHERE id IN (${ph})`,
        createdServiceOrderIds,
      );
    }
    if (createdProductOrderIds.length > 0) {
      const ph = createdProductOrderIds.map(() => '?').join(', ');
      await orderDb.executeMutation(
        `DELETE FROM product_orders WHERE id IN (${ph})`,
        createdProductOrderIds,
      );
    }
    if (createdCatalogSvcIds.length > 0) {
      const ph = createdCatalogSvcIds.map(() => '?').join(', ');
      await catalogDb.executeMutation(
        `DELETE FROM services WHERE id IN (${ph})`,
        createdCatalogSvcIds,
      );
    }
    for (const cid of createdCatalogCatIds) {
      await catalogDb.executeMutation('DELETE FROM service_categories WHERE id = ?', [cid]);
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
      closeHttpServer(productServer),
      closeHttpServer(catalogServer),
      closeHttpServer(userServer),
      closeHttpServer(authServer),
    ]);
    await Promise.all([
      orderDb.close(),
      productDb.close(),
      catalogDb.close(),
      userDb.close(),
      authDb.close(),
    ]);
  }
});
