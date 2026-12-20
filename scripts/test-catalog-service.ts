import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import type {
  ApiErrorEnvelope,
  ApiSuccessEnvelope,
  AuthTokensDto,
  CatalogCategoryDto,
  CatalogOptionDto,
  CatalogPackageDto,
  CatalogServiceDto,
  PaginationMeta,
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

loadMonorepoEnv();

async function requestJson<T>(
  url: string,
  options: { method?: string; token?: string; body?: unknown } = {},
): Promise<{ status: number; json: T }> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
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

test('Catalog Service & API Gateway E2E Suite (Categories Hierarchy, Services, Packages, Options, Price History, Search/Filter/Pagination, Soft Delete & RBAC)', async (t) => {
  const authDb: IsolatedMysqlDatabase = createAuthDatabase();
  const catalogDb: IsolatedMysqlDatabase = createCatalogDatabase();
  const authConfig = readAuthServiceConfig();
  const jwtConfig = readJwtAuthConfig();

  const authApp = createAuthServiceApp(authDb, { config: authConfig });
  const authServer = authApp.listen(0);
  const authBaseUrl = `http://127.0.0.1:${(authServer.address() as AddressInfo).port}`;

  const catalogApp = createCatalogServiceApp(catalogDb, { jwtConfig });
  const catalogServer = catalogApp.listen(0);
  const catalogBaseUrl = `http://127.0.0.1:${(catalogServer.address() as AddressInfo).port}`;

  const gatewayApp = createGatewayApp({
    authServiceUrl: authBaseUrl,
    catalogServiceUrl: catalogBaseUrl,
    jwt: jwtConfig,
  });
  const gatewayServer = gatewayApp.listen(0);
  const gatewayPort = (gatewayServer.address() as AddressInfo).port;
  const gatewayAuthUrl = `http://127.0.0.1:${gatewayPort}/api/v1/auth`;
  const gatewayCatalogUrl = `http://127.0.0.1:${gatewayPort}/api/v1/catalog`;

  const runId = randomUUID().slice(0, 8).toLowerCase();
  const custEmail = `cat.cust.${runId}@cleanhome.test`;
  const staffEmail = `cat.staff.${runId}@cleanhome.test`;
  const adminEmail = `cat.admin.${runId}@cleanhome.test`;
  const createdEmails = [custEmail, staffEmail, adminEmail];

  const createdCategoryIds: number[] = [];
  const createdServiceIds: number[] = [];

  let customerToken = '';
  let staffToken = '';
  let adminToken = '';

  try {
    // Provision CUSTOMER, STAFF, and ADMIN test accounts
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

    const [custLogin, staffLogin, adminLogin] = await Promise.all([
      requestJson<ApiSuccessEnvelope<AuthTokensDto>>(`${gatewayAuthUrl}/login`, {
        method: 'POST',
        body: { email: custEmail, password: 'CustPass123' },
      }),
      requestJson<ApiSuccessEnvelope<AuthTokensDto>>(`${gatewayAuthUrl}/login`, {
        method: 'POST',
        body: { email: staffEmail, password: 'StaffPass123' },
      }),
      requestJson<ApiSuccessEnvelope<AuthTokensDto>>(`${gatewayAuthUrl}/login`, {
        method: 'POST',
        body: { email: adminEmail, password: 'AdminPass123' },
      }),
    ]);
    customerToken = custLogin.json.data.accessToken;
    staffToken = staffLogin.json.data.accessToken;
    adminToken = adminLogin.json.data.accessToken;

    await t.test('1. Database isolation & public read endpoints work without JWT', async () => {
      await assert.rejects(
        () => catalogDb.queryRows('SELECT * FROM cleanhome_auth.user_credentials LIMIT 1'),
        (err: unknown) => {
          const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
          return code === 'ER_TABLEACCESS_DENIED_ERROR' || code === 'ER_DBACCESS_DENIED_ERROR';
        },
      );

      const catRes = await requestJson<ApiSuccessEnvelope<CatalogCategoryDto[]>>(
        `${gatewayCatalogUrl}/categories`,
      );
      assert.equal(catRes.status, 200);
      assert.ok(Array.isArray(catRes.json.data));
      assert.ok(catRes.json.data.length >= 3);

      const svcRes = await requestJson<ApiSuccessEnvelope<CatalogServiceDto[]>>(
        `${gatewayCatalogUrl}/services?page=1&limit=10`,
      );
      assert.equal(svcRes.status, 200);
      assert.ok(svcRes.json.data.length >= 1);
      const meta = svcRes.json.meta as unknown as PaginationMeta;
      assert.equal(meta.page, 1);
      assert.equal(meta.limit, 10);
      assert.ok(meta.total >= svcRes.json.data.length);
    });

    await t.test(
      '2. RBAC: Unauthenticated, CUSTOMER, and STAFF cannot modify Catalog data',
      async () => {
        const unauthRes = await requestJson<ApiErrorEnvelope>(`${gatewayCatalogUrl}/categories`, {
          method: 'POST',
          body: { name: 'Unauthorized Cat' },
        });
        assert.equal(unauthRes.status, 401);
        assert.equal(unauthRes.json.error.code, 'AUTH_TOKEN_REQUIRED');

        const custCatRes = await requestJson<ApiErrorEnvelope>(`${gatewayCatalogUrl}/categories`, {
          method: 'POST',
          token: customerToken,
          body: { name: 'Customer Hack Cat' },
        });
        assert.equal(custCatRes.status, 403);
        assert.equal(custCatRes.json.error.code, 'FORBIDDEN_ROLE');

        const staffSvcRes = await requestJson<ApiErrorEnvelope>(`${gatewayCatalogUrl}/services`, {
          method: 'POST',
          token: staffToken,
          body: {
            categoryId: 1,
            name: 'Staff Hack Service',
            basePrice: 100000,
            baseDurationMinutes: 60,
          },
        });
        assert.equal(staffSvcRes.status, 403);
        assert.equal(staffSvcRes.json.error.code, 'FORBIDDEN_ROLE');

        // Direct Catalog Service write by CUSTOMER is also blocked (defense-in-depth)
        const directCust = await requestJson<ApiErrorEnvelope>(
          `${catalogBaseUrl}/api/v1/catalog/categories`,
          {
            method: 'POST',
            token: customerToken,
            body: { name: 'Direct Bypass Attempt' },
          },
        );
        assert.equal(directCust.status, 403);
      },
    );

    let parentCategoryId = 0;
    let childCategoryId = 0;

    await t.test(
      '3. ADMIN Category CRUD with parent/child hierarchy, tree view, cycle guard & validation',
      async () => {
        const parentRes = await requestJson<ApiSuccessEnvelope<CatalogCategoryDto>>(
          `${gatewayCatalogUrl}/categories`,
          {
            method: 'POST',
            token: adminToken,
            body: {
              code: `CAT-PARENT-${runId.toUpperCase()}`,
              slug: `parent-cat-${runId}`,
              name: `Danh mục cha ${runId}`,
              description: 'Nhóm dịch vụ vệ sinh cao cấp',
              imageUrl: 'https://cdn.cleanhome.vn/categories/parent.png',
              sortOrder: 10,
              status: 'ACTIVE',
            },
          },
        );
        assert.equal(parentRes.status, 201);
        parentCategoryId = parentRes.json.data.id;
        createdCategoryIds.push(parentCategoryId);
        assert.equal(parentRes.json.data.parentId, null);

        const childRes = await requestJson<ApiSuccessEnvelope<CatalogCategoryDto>>(
          `${gatewayCatalogUrl}/categories`,
          {
            method: 'POST',
            token: adminToken,
            body: {
              parentId: parentCategoryId,
              code: `CAT-CHILD-${runId.toUpperCase()}`,
              slug: `child-cat-${runId}`,
              name: `Danh mục con ${runId}`,
              description: 'Dịch vụ chuyên biệt',
              imageUrl: '/images/categories/child.png',
              sortOrder: 1,
            },
          },
        );
        assert.equal(childRes.status, 201);
        childCategoryId = childRes.json.data.id;
        createdCategoryIds.push(childCategoryId);
        assert.equal(childRes.json.data.parentId, parentCategoryId);

        // Tree endpoint nests child under parent
        const treeRes = await requestJson<ApiSuccessEnvelope<CatalogCategoryDto[]>>(
          `${gatewayCatalogUrl}/categories?tree=true`,
        );
        assert.equal(treeRes.status, 200);
        const parentNode = treeRes.json.data.find((c) => c.id === parentCategoryId);
        assert.ok(parentNode, 'Expected parent category in tree response');
        assert.ok(parentNode.children?.some((ch) => ch.id === childCategoryId));

        // Category detail includes children
        const detailRes = await requestJson<ApiSuccessEnvelope<CatalogCategoryDto>>(
          `${gatewayCatalogUrl}/categories/${parentCategoryId}`,
        );
        assert.equal(detailRes.status, 200);
        assert.ok(detailRes.json.data.children?.some((ch) => ch.id === childCategoryId));

        // Setting parentId to itself or creating cycle returns 400
        const selfCycleRes = await requestJson<ApiErrorEnvelope>(
          `${gatewayCatalogUrl}/categories/${parentCategoryId}`,
          {
            method: 'PATCH',
            token: adminToken,
            body: { parentId: parentCategoryId },
          },
        );
        assert.equal(selfCycleRes.status, 400);
        assert.equal(selfCycleRes.json.error.code, 'INVALID_CATEGORY_PARENT');

        const deepCycleRes = await requestJson<ApiErrorEnvelope>(
          `${gatewayCatalogUrl}/categories/${parentCategoryId}`,
          {
            method: 'PATCH',
            token: adminToken,
            body: { parentId: childCategoryId },
          },
        );
        assert.equal(deepCycleRes.status, 400);
        assert.equal(deepCycleRes.json.error.code, 'INVALID_CATEGORY_PARENT');

        // Update category
        const updateCatRes = await requestJson<ApiSuccessEnvelope<CatalogCategoryDto>>(
          `${gatewayCatalogUrl}/categories/${childCategoryId}`,
          {
            method: 'PATCH',
            token: adminToken,
            body: {
              name: `Danh mục con cập nhật ${runId}`,
              sortOrder: 2,
            },
          },
        );
        assert.equal(updateCatRes.status, 200);
        assert.equal(updateCatRes.json.data.sortOrder, 2);
      },
    );

    let serviceId = 0;

    await t.test(
      '4. ADMIN Service CRUD, validation, immutable price history, search, filter & pagination',
      async () => {
        // Negative price & zero duration rejected
        const negPriceRes = await requestJson<ApiErrorEnvelope>(`${gatewayCatalogUrl}/services`, {
          method: 'POST',
          token: adminToken,
          body: {
            categoryId: childCategoryId,
            name: 'Invalid Price Service',
            basePrice: -50000,
            baseDurationMinutes: 60,
          },
        });
        assert.equal(negPriceRes.status, 400);
        assert.equal(negPriceRes.json.error.code, 'VALIDATION_ERROR');

        const zeroDurationRes = await requestJson<ApiErrorEnvelope>(
          `${gatewayCatalogUrl}/services`,
          {
            method: 'POST',
            token: adminToken,
            body: {
              categoryId: childCategoryId,
              name: 'Invalid Duration Service',
              basePrice: 100000,
              baseDurationMinutes: 0,
            },
          },
        );
        assert.equal(zeroDurationRes.status, 400);
        assert.equal(zeroDurationRes.json.error.code, 'VALIDATION_ERROR');

        // Create service with decimal basePrice and gallery image
        const createSvcRes = await requestJson<ApiSuccessEnvelope<CatalogServiceDto>>(
          `${gatewayCatalogUrl}/services`,
          {
            method: 'POST',
            token: adminToken,
            body: {
              categoryId: childCategoryId,
              code: `SVC-TEST-${runId.toUpperCase()}`,
              slug: `svc-test-${runId}`,
              name: `Vệ sinh biệt thự ${runId}`,
              shortDescription: 'Làm sạch toàn diện biệt thự cao cấp',
              unitLabel: 'gói',
              basePrice: '1500000.00',
              baseDurationMinutes: 240,
              images: [
                {
                  imageUrl: '/images/services/villa.png',
                  altText: 'Vệ sinh biệt thự',
                  isPrimary: true,
                },
              ],
            },
          },
        );
        assert.equal(createSvcRes.status, 201);
        serviceId = createSvcRes.json.data.id;
        createdServiceIds.push(serviceId);
        assert.equal(createSvcRes.json.data.basePrice, '1500000.00');
        assert.equal(createSvcRes.json.data.images.length, 1);

        // Update basePrice -> MUST preserve old price row in service_prices (no overwrite)
        const patchSvcRes = await requestJson<ApiSuccessEnvelope<CatalogServiceDto>>(
          `${gatewayCatalogUrl}/services/${serviceId}`,
          {
            method: 'PATCH',
            token: adminToken,
            body: {
              basePrice: '1750000.00',
              baseDurationMinutes: 270,
            },
          },
        );
        assert.equal(patchSvcRes.status, 200);
        assert.equal(patchSvcRes.json.data.basePrice, '1750000.00');
        assert.equal(patchSvcRes.json.data.baseDurationMinutes, 270);

        const priceRows = await catalogDb.queryRows<RowDataPacket[]>(
          `SELECT unit_price, is_active, effective_to
           FROM service_prices
           WHERE service_id = ? AND service_option_id IS NULL
           ORDER BY id ASC`,
          [serviceId],
        );
        assert.equal(priceRows.length, 2);
        assert.equal(Number(priceRows[0].unit_price), 1500000);
        assert.equal(Number(priceRows[0].is_active), 0);
        assert.ok(priceRows[0].effective_to !== null);
        assert.equal(Number(priceRows[1].unit_price), 1750000);
        assert.equal(Number(priceRows[1].is_active), 1);

        // Search & filter by parent category (includes child category services)
        const searchRes = await requestJson<ApiSuccessEnvelope<CatalogServiceDto[]>>(
          `${gatewayCatalogUrl}/services?search=${encodeURIComponent(runId)}&categoryId=${parentCategoryId}&page=1&limit=5`,
        );
        assert.equal(searchRes.status, 200);
        assert.equal(searchRes.json.data.length, 1);
        assert.equal(searchRes.json.data[0].id, serviceId);
        const searchMeta = searchRes.json.meta as unknown as PaginationMeta;
        assert.equal(searchMeta.total, 1);
        assert.equal(searchMeta.totalPages, 1);
      },
    );

    let packageId = 0;
    let optionId = 0;

    await t.test(
      '5. Packages & Options CRUD, toggling isActive, price validation & history preservation',
      async () => {
        // Negative package price rejected
        const badPkg = await requestJson<ApiErrorEnvelope>(
          `${gatewayCatalogUrl}/services/${serviceId}/packages`,
          {
            method: 'POST',
            token: adminToken,
            body: { name: 'Bad Pkg', price: -10, durationMinutes: 60 },
          },
        );
        assert.equal(badPkg.status, 400);

        // Create package
        const pkgRes = await requestJson<ApiSuccessEnvelope<CatalogPackageDto>>(
          `${gatewayCatalogUrl}/services/${serviceId}/packages`,
          {
            method: 'POST',
            token: adminToken,
            body: {
              code: `PKG-VIP-${runId.toUpperCase()}`,
              name: 'Gói VIP toàn diện',
              description: 'Bao gồm khử khuẩn hơi nước nóng',
              price: '2500000.00',
              durationMinutes: 360,
              isActive: true,
              sortOrder: 1,
            },
          },
        );
        assert.equal(pkgRes.status, 201);
        packageId = pkgRes.json.data.id;
        assert.equal(pkgRes.json.data.price, '2500000.00');
        assert.equal(pkgRes.json.data.durationMinutes, 360);
        assert.equal(pkgRes.json.data.isActive, true);

        // Update package price & disable it
        const patchPkg = await requestJson<ApiSuccessEnvelope<CatalogPackageDto>>(
          `${gatewayCatalogUrl}/packages/${packageId}`,
          {
            method: 'PATCH',
            token: adminToken,
            body: {
              price: '2800000.00',
              isActive: false,
            },
          },
        );
        assert.equal(patchPkg.status, 200);
        assert.equal(patchPkg.json.data.price, '2800000.00');
        assert.equal(patchPkg.json.data.isActive, false);

        // Create option
        const optRes = await requestJson<ApiSuccessEnvelope<CatalogOptionDto>>(
          `${gatewayCatalogUrl}/services/${serviceId}/options`,
          {
            method: 'POST',
            token: adminToken,
            body: {
              code: `OPT-STEAM-${runId.toUpperCase()}`,
              name: 'Xông tinh dầu khử mùi',
              description: 'Khử mùi tự nhiên sau khi dọn',
              optionType: 'ADDON',
              price: '150000.00',
              durationMinutes: 30,
              isActive: true,
              sortOrder: 1,
            },
          },
        );
        assert.equal(optRes.status, 201);
        optionId = optRes.json.data.id;
        assert.equal(optRes.json.data.price, '150000.00');
        assert.equal(optRes.json.data.isActive, true);

        // Update option
        const patchOpt = await requestJson<ApiSuccessEnvelope<CatalogOptionDto>>(
          `${gatewayCatalogUrl}/options/${optionId}`,
          {
            method: 'PATCH',
            token: adminToken,
            body: {
              price: '180000.00',
              isActive: true,
            },
          },
        );
        assert.equal(patchOpt.status, 200);
        assert.equal(patchOpt.json.data.price, '180000.00');

        // Public detail hides disabled package, shows active option, omits priceHistory
        const publicDetail = await requestJson<ApiSuccessEnvelope<CatalogServiceDto>>(
          `${gatewayCatalogUrl}/services/${serviceId}`,
        );
        assert.equal(publicDetail.status, 200);
        assert.equal(publicDetail.json.data.packages?.length, 0);
        assert.equal(publicDetail.json.data.options?.length, 1);
        assert.equal(publicDetail.json.data.priceHistory, undefined);

        // ADMIN detail shows disabled package, active option, and immutable priceHistory
        const adminDetail = await requestJson<ApiSuccessEnvelope<CatalogServiceDto>>(
          `${gatewayCatalogUrl}/services/${serviceId}`,
          { token: adminToken },
        );
        assert.equal(adminDetail.status, 200);
        assert.equal(adminDetail.json.data.packages?.length, 1);
        assert.equal(adminDetail.json.data.packages?.[0].isActive, false);
        assert.ok((adminDetail.json.data.priceHistory?.length ?? 0) >= 6);
      },
    );

    await t.test(
      '6. Soft delete preserves historical data in MySQL while hiding records from public APIs',
      async () => {
        const delSvc = await requestJson<ApiSuccessEnvelope<{ deleted: boolean; id: number }>>(
          `${gatewayCatalogUrl}/services/${serviceId}`,
          { method: 'DELETE', token: adminToken },
        );
        assert.equal(delSvc.status, 200);
        assert.equal(delSvc.json.data.deleted, true);

        // Public GET returns 404 for soft-deleted service
        const getDeletedSvc = await requestJson<ApiErrorEnvelope>(
          `${gatewayCatalogUrl}/services/${serviceId}`,
        );
        assert.equal(getDeletedSvc.status, 404);

        // DB row & historical service_prices remain preserved
        const svcDbRows = await catalogDb.queryRows<RowDataPacket[]>(
          'SELECT deleted_at, status FROM services WHERE id = ?',
          [serviceId],
        );
        assert.equal(svcDbRows.length, 1);
        assert.ok(svcDbRows[0].deleted_at !== null);
        assert.equal(svcDbRows[0].status, 'INACTIVE');

        const delCat = await requestJson<ApiSuccessEnvelope<{ deleted: boolean; id: number }>>(
          `${gatewayCatalogUrl}/categories/${childCategoryId}`,
          { method: 'DELETE', token: adminToken },
        );
        assert.equal(delCat.status, 200);
        assert.equal(delCat.json.data.deleted, true);

        const getDeletedCat = await requestJson<ApiErrorEnvelope>(
          `${gatewayCatalogUrl}/categories/${childCategoryId}`,
        );
        assert.equal(getDeletedCat.status, 404);
      },
    );
  } finally {
    if (createdServiceIds.length > 0) {
      const ph = createdServiceIds.map(() => '?').join(', ');
      await catalogDb.executeMutation(
        `DELETE FROM services WHERE id IN (${ph})`,
        createdServiceIds,
      );
    }
    // Delete children before parents
    for (const catId of [...createdCategoryIds].reverse()) {
      await catalogDb.executeMutation('DELETE FROM service_categories WHERE id = ?', [catId]);
    }
    for (const email of createdEmails) {
      await authDb.executeMutation('DELETE FROM login_attempts WHERE identifier_hash = ?', [
        sha256Hex(email),
      ]);
      await authDb.executeMutation('DELETE FROM user_credentials WHERE email = ?', [email]);
    }
    await Promise.all([
      closeHttpServer(gatewayServer),
      closeHttpServer(catalogServer),
      closeHttpServer(authServer),
    ]);
    await Promise.all([catalogDb.close(), authDb.close()]);
  }
});
