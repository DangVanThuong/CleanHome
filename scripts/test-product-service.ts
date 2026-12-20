import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import type {
  ApiErrorEnvelope,
  ApiSuccessEnvelope,
  AuthTokensDto,
  PaginationMeta,
  ProductCategoryDto,
  ProductDto,
  ProductVariantDto,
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
  createProductDatabase,
  createProductServiceApp,
} from '../backend/services/product-service/src/index.js';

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

test('Product Service & API Gateway E2E Suite (Categories Hierarchy, Products, SKU Variants, Attributes, Immutable Price History, Search/Filter/Pagination, Soft Delete & RBAC)', async (t) => {
  const authDb: IsolatedMysqlDatabase = createAuthDatabase();
  const productDb: IsolatedMysqlDatabase = createProductDatabase();
  const authConfig = readAuthServiceConfig();
  const jwtConfig = readJwtAuthConfig();

  const authApp = createAuthServiceApp(authDb, { config: authConfig });
  const authServer = authApp.listen(0);
  const authBaseUrl = `http://127.0.0.1:${(authServer.address() as AddressInfo).port}`;

  const productApp = createProductServiceApp(productDb, { jwtConfig });
  const productServer = productApp.listen(0);
  const productBaseUrl = `http://127.0.0.1:${(productServer.address() as AddressInfo).port}`;

  const gatewayApp = createGatewayApp({
    authServiceUrl: authBaseUrl,
    productServiceUrl: productBaseUrl,
    jwt: jwtConfig,
  });
  const gatewayServer = gatewayApp.listen(0);
  const gatewayPort = (gatewayServer.address() as AddressInfo).port;
  const gatewayAuthUrl = `http://127.0.0.1:${gatewayPort}/api/v1/auth`;
  const gatewayProductsUrl = `http://127.0.0.1:${gatewayPort}/api/v1/products`;

  const runId = randomUUID().slice(0, 8).toLowerCase();
  const runUpper = runId.toUpperCase();
  const custEmail = `prd.cust.${runId}@cleanhome.test`;
  const staffEmail = `prd.staff.${runId}@cleanhome.test`;
  const adminEmail = `prd.admin.${runId}@cleanhome.test`;
  const createdEmails = [custEmail, staffEmail, adminEmail];

  const createdCategoryIds: number[] = [];
  const createdProductIds: number[] = [];

  let customerToken = '';
  let staffToken = '';
  let adminToken = '';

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

    await t.test(
      '1. Database isolation (no cleanhome_auth or stock columns) & public read endpoints work without JWT',
      async () => {
        await assert.rejects(
          () => productDb.queryRows('SELECT * FROM cleanhome_auth.user_credentials LIMIT 1'),
          (err: unknown) => {
            const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
            return code === 'ER_TABLEACCESS_DENIED_ERROR' || code === 'ER_DBACCESS_DENIED_ERROR';
          },
        );
        await assert.rejects(
          () => productDb.queryRows('SELECT * FROM cleanhome_inventory.inventory_items LIMIT 1'),
          (err: unknown) => {
            const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
            return code === 'ER_TABLEACCESS_DENIED_ERROR' || code === 'ER_DBACCESS_DENIED_ERROR';
          },
        );

        const catRes = await requestJson<ApiSuccessEnvelope<ProductCategoryDto[]>>(
          `${gatewayProductsUrl}/categories`,
        );
        assert.equal(catRes.status, 200);
        assert.ok(catRes.json.data.length >= 3);

        const prodRes = await requestJson<ApiSuccessEnvelope<ProductDto[]>>(
          `${gatewayProductsUrl}?page=1&limit=10`,
        );
        assert.equal(prodRes.status, 200);
        assert.ok(prodRes.json.data.length >= 1);
        const meta = prodRes.json.meta as unknown as PaginationMeta;
        assert.equal(meta.page, 1);
        assert.equal(meta.limit, 10);
        assert.ok(meta.total >= prodRes.json.data.length);
      },
    );

    await t.test(
      '2. RBAC: Unauthenticated, CUSTOMER, and STAFF cannot modify Product data',
      async () => {
        const unauthRes = await requestJson<ApiErrorEnvelope>(`${gatewayProductsUrl}/categories`, {
          method: 'POST',
          body: { name: 'Unauthorized Cat' },
        });
        assert.equal(unauthRes.status, 401);

        const custCatRes = await requestJson<ApiErrorEnvelope>(`${gatewayProductsUrl}/categories`, {
          method: 'POST',
          token: customerToken,
          body: { name: 'Customer Hack Cat' },
        });
        assert.equal(custCatRes.status, 403);
        assert.equal(custCatRes.json.error.code, 'FORBIDDEN_ROLE');

        const staffProdRes = await requestJson<ApiErrorEnvelope>(`${gatewayProductsUrl}`, {
          method: 'POST',
          token: staffToken,
          body: {
            categoryId: 1,
            name: 'Staff Hack Product',
            basePrice: 50000,
          },
        });
        assert.equal(staffProdRes.status, 403);
        assert.equal(staffProdRes.json.error.code, 'FORBIDDEN_ROLE');

        // Direct Product Service write by CUSTOMER is also blocked
        const directCust = await requestJson<ApiErrorEnvelope>(
          `${productBaseUrl}/api/v1/products/categories`,
          {
            method: 'POST',
            token: customerToken,
            body: { name: 'Direct Bypass' },
          },
        );
        assert.equal(directCust.status, 403);
      },
    );

    let parentCategoryId = 0;
    let childCategoryId = 0;

    await t.test(
      '3. ADMIN Product Category CRUD with parent/child hierarchy, tree view & cycle protection',
      async () => {
        const parentRes = await requestJson<ApiSuccessEnvelope<ProductCategoryDto>>(
          `${gatewayProductsUrl}/categories`,
          {
            method: 'POST',
            token: adminToken,
            body: {
              code: `PCAT-P-${runUpper}`,
              slug: `pcat-parent-${runId}`,
              name: `Hóa chất tẩy rửa ${runId}`,
              description: 'Nhóm hóa chất vệ sinh nhà cửa',
              imageUrl: 'https://cdn.cleanhome.vn/pcats/parent.png',
              sortOrder: 5,
            },
          },
        );
        assert.equal(parentRes.status, 201);
        parentCategoryId = parentRes.json.data.id;
        createdCategoryIds.push(parentCategoryId);

        const childRes = await requestJson<ApiSuccessEnvelope<ProductCategoryDto>>(
          `${gatewayProductsUrl}/categories`,
          {
            method: 'POST',
            token: adminToken,
            body: {
              parentId: parentCategoryId,
              code: `PCAT-C-${runUpper}`,
              slug: `pcat-child-${runId}`,
              name: `Nước lau sàn ${runId}`,
              imageUrl: '/images/pcats/floor.png',
              sortOrder: 1,
            },
          },
        );
        assert.equal(childRes.status, 201);
        childCategoryId = childRes.json.data.id;
        createdCategoryIds.push(childCategoryId);
        assert.equal(childRes.json.data.parentId, parentCategoryId);

        const treeRes = await requestJson<ApiSuccessEnvelope<ProductCategoryDto[]>>(
          `${gatewayProductsUrl}/categories?tree=true`,
        );
        const parentNode = treeRes.json.data.find((c) => c.id === parentCategoryId);
        assert.ok(parentNode?.children?.some((ch) => ch.id === childCategoryId));

        // Self-cycle & deep-cycle prevented
        const selfCycle = await requestJson<ApiErrorEnvelope>(
          `${gatewayProductsUrl}/categories/${parentCategoryId}`,
          {
            method: 'PATCH',
            token: adminToken,
            body: { parentId: parentCategoryId },
          },
        );
        assert.equal(selfCycle.status, 400);
        assert.equal(selfCycle.json.error.code, 'INVALID_CATEGORY_PARENT');

        const deepCycle = await requestJson<ApiErrorEnvelope>(
          `${gatewayProductsUrl}/categories/${parentCategoryId}`,
          {
            method: 'PATCH',
            token: adminToken,
            body: { parentId: childCategoryId },
          },
        );
        assert.equal(deepCycle.status, 400);
        assert.equal(deepCycle.json.error.code, 'INVALID_CATEGORY_PARENT');

        // Update category
        const patchCat = await requestJson<ApiSuccessEnvelope<ProductCategoryDto>>(
          `${gatewayProductsUrl}/categories/${childCategoryId}`,
          {
            method: 'PATCH',
            token: adminToken,
            body: { description: 'Cập nhật mô tả danh mục con' },
          },
        );
        assert.equal(patchCat.status, 200);
        assert.equal(patchCat.json.data.description, 'Cập nhật mô tả danh mục con');
      },
    );

    let productId = 0;

    await t.test(
      '4. ADMIN Product CRUD, validation, compareAtPrice check, immutable price history, search/filter/pagination',
      async () => {
        // Negative price rejected
        const negPrice = await requestJson<ApiErrorEnvelope>(gatewayProductsUrl, {
          method: 'POST',
          token: adminToken,
          body: { categoryId: childCategoryId, name: 'Bad Product', basePrice: -1000 },
        });
        assert.equal(negPrice.status, 400);

        // compareAtPrice < basePrice rejected
        const badCompare = await requestJson<ApiErrorEnvelope>(gatewayProductsUrl, {
          method: 'POST',
          token: adminToken,
          body: {
            categoryId: childCategoryId,
            name: 'Bad Compare Product',
            basePrice: 100000,
            compareAtPrice: 80000,
          },
        });
        assert.equal(badCompare.status, 400);

        // Create product with attributes & images
        const createRes = await requestJson<ApiSuccessEnvelope<ProductDto>>(gatewayProductsUrl, {
          method: 'POST',
          token: adminToken,
          body: {
            categoryId: childCategoryId,
            sku: `PRD-TEST-${runUpper}`,
            slug: `prd-test-${runId}`,
            name: `Nước lau sàn Enzyme ${runId}`,
            shortDescription: 'Làm sạch dịu nhẹ hương quế',
            brand: 'CleanHome Bio',
            unitLabel: 'chai',
            basePrice: '99000.00',
            compareAtPrice: '129000.00',
            status: 'ACTIVE',
            attributes: [
              {
                attributeKey: 'scent',
                attributeLabel: 'Mùi hương',
                attributeValue: 'Quế cam',
              },
            ],
            images: [
              {
                imageUrl: '/images/products/enzyme.png',
                altText: 'Nước lau sàn Enzyme',
                isPrimary: true,
              },
            ],
          },
        });
        assert.equal(createRes.status, 201);
        productId = createRes.json.data.id;
        createdProductIds.push(productId);
        assert.equal(createRes.json.data.basePrice, '99000.00');
        assert.equal(createRes.json.data.compareAtPrice, '129000.00');
        assert.equal(createRes.json.data.attributes.length, 1);
        assert.equal(createRes.json.data.images.length, 1);

        // Update product price -> must preserve previous price history row
        const patchPrice = await requestJson<ApiSuccessEnvelope<ProductDto>>(
          `${gatewayProductsUrl}/${productId}`,
          {
            method: 'PATCH',
            token: adminToken,
            body: {
              basePrice: '115000.00',
              compareAtPrice: '149000.00',
              priceChangeReason: 'Điều chỉnh giá quý 1',
            },
          },
        );
        assert.equal(patchPrice.status, 200);
        assert.equal(patchPrice.json.data.basePrice, '115000.00');

        const historyRows = await productDb.queryRows<RowDataPacket[]>(
          `SELECT price, compare_at_price, is_active, effective_to, change_reason
           FROM product_price_history
           WHERE product_id = ? AND variant_id IS NULL
           ORDER BY id ASC`,
          [productId],
        );
        assert.equal(historyRows.length, 2);
        assert.equal(Number(historyRows[0].price), 99000);
        assert.equal(Number(historyRows[0].is_active), 0);
        assert.ok(historyRows[0].effective_to !== null);
        assert.equal(Number(historyRows[1].price), 115000);
        assert.equal(Number(historyRows[1].compare_at_price), 149000);
        assert.equal(Number(historyRows[1].is_active), 1);

        // Search & filter by parent category (includes child category)
        const searchRes = await requestJson<ApiSuccessEnvelope<ProductDto[]>>(
          `${gatewayProductsUrl}?search=${encodeURIComponent(runId)}&categoryId=${parentCategoryId}&page=1&limit=5`,
        );
        assert.equal(searchRes.status, 200);
        assert.equal(searchRes.json.data.length, 1);
        assert.equal(searchRes.json.data[0].id, productId);
        const searchMeta = searchRes.json.meta as unknown as PaginationMeta;
        assert.equal(searchMeta.total, 1);
        assert.equal(searchMeta.totalPages, 1);
      },
    );

    let variant1Id = 0;
    let variant2Id = 0;

    await t.test(
      '5. SKU Variant CRUD, duplicate SKU rejection, attributes, price history & soft delete',
      async () => {
        const sku1 = `VAR-${runUpper}-500ML`;
        const sku2 = `VAR-${runUpper}-2L`;

        const createV1 = await requestJson<ApiSuccessEnvelope<ProductVariantDto>>(
          `${gatewayProductsUrl}/${productId}/variants`,
          {
            method: 'POST',
            token: adminToken,
            body: {
              sku: sku1,
              variantName: 'Chai 500ml',
              price: '65000.00',
              compareAtPrice: '80000.00',
              weightGrams: 550,
              isDefault: false,
              attributes: [
                {
                  attributeKey: 'volume',
                  attributeLabel: 'Dung tích',
                  attributeValue: '500 ml',
                },
              ],
            },
          },
        );
        assert.equal(createV1.status, 201);
        variant1Id = createV1.json.data.id;
        assert.equal(createV1.json.data.sku, sku1);
        assert.equal(createV1.json.data.isDefault, true); // First variant auto-default
        assert.equal(createV1.json.data.attributes.length, 1);

        // Duplicate SKU rejected with 409 SKU_ALREADY_EXISTS
        const dupSku = await requestJson<ApiErrorEnvelope>(
          `${gatewayProductsUrl}/${productId}/variants`,
          {
            method: 'POST',
            token: adminToken,
            body: {
              sku: sku1.toLowerCase(), // Case-insensitive normalization catches duplicate!
              variantName: 'Duplicate SKU',
              price: '70000.00',
            },
          },
        );
        assert.equal(dupSku.status, 409);
        assert.equal(dupSku.json.error.code, 'SKU_ALREADY_EXISTS');

        // Create second variant with isDefault: true
        const createV2 = await requestJson<ApiSuccessEnvelope<ProductVariantDto>>(
          `${gatewayProductsUrl}/${productId}/variants`,
          {
            method: 'POST',
            token: adminToken,
            body: {
              sku: sku2,
              variantName: 'Can 2L',
              price: '195000.00',
              compareAtPrice: '230000.00',
              weightGrams: 2200,
              isDefault: true,
              attributes: [
                {
                  attributeKey: 'volume',
                  attributeLabel: 'Dung tích',
                  attributeValue: '2000 ml',
                },
              ],
            },
          },
        );
        assert.equal(createV2.status, 201);
        variant2Id = createV2.json.data.id;
        assert.equal(createV2.json.data.isDefault, true);

        // Update variant 1 price (preserves history) & negative price rejected
        const negVarPrice = await requestJson<ApiErrorEnvelope>(
          `${gatewayProductsUrl}/variants/${variant1Id}`,
          {
            method: 'PATCH',
            token: adminToken,
            body: { price: -5 },
          },
        );
        assert.equal(negVarPrice.status, 400);

        const patchV1 = await requestJson<ApiSuccessEnvelope<ProductVariantDto>>(
          `${gatewayProductsUrl}/variants/${variant1Id}`,
          {
            method: 'PATCH',
            token: adminToken,
            body: {
              price: '69000.00',
              compareAtPrice: '85000.00',
            },
          },
        );
        assert.equal(patchV1.status, 200);
        assert.equal(patchV1.json.data.price, '69000.00');

        // Product detail returns both variants for public, plus priceHistory for ADMIN
        const publicDetail = await requestJson<ApiSuccessEnvelope<ProductDto>>(
          `${gatewayProductsUrl}/${productId}`,
        );
        assert.equal(publicDetail.status, 200);
        assert.equal(publicDetail.json.data.hasVariants, true);
        assert.equal(publicDetail.json.data.variants?.length, 2);
        assert.equal(publicDetail.json.data.priceHistory, undefined);

        const adminDetail = await requestJson<ApiSuccessEnvelope<ProductDto>>(
          `${gatewayProductsUrl}/${productId}`,
          { token: adminToken },
        );
        assert.equal(adminDetail.status, 200);
        assert.ok((adminDetail.json.data.priceHistory?.length ?? 0) >= 5);

        // Soft-delete default variant (variant2) -> variant1 promoted to default & price history kept
        const delV2 = await requestJson<ApiSuccessEnvelope<{ deleted: boolean; id: number }>>(
          `${gatewayProductsUrl}/variants/${variant2Id}`,
          { method: 'DELETE', token: adminToken },
        );
        assert.equal(delV2.status, 200);
        assert.equal(delV2.json.data.deleted, true);

        const afterDelDetail = await requestJson<ApiSuccessEnvelope<ProductDto>>(
          `${gatewayProductsUrl}/${productId}`,
        );
        assert.equal(afterDelDetail.json.data.variants?.length, 1);
        assert.equal(afterDelDetail.json.data.variants?.[0].id, variant1Id);
        assert.equal(afterDelDetail.json.data.variants?.[0].isDefault, true);

        // Historical DB row for soft-deleted variant still exists
        const v2Db = await productDb.queryRows<RowDataPacket[]>(
          'SELECT deleted_at, status FROM product_variants WHERE id = ?',
          [variant2Id],
        );
        assert.equal(v2Db.length, 1);
        assert.ok(v2Db[0].deleted_at !== null);
        assert.equal(v2Db[0].status, 'INACTIVE');
      },
    );

    await t.test(
      '6. Soft-deleting Product & Category hides them from public reads while preserving history',
      async () => {
        const delProd = await requestJson<ApiSuccessEnvelope<{ deleted: boolean; id: number }>>(
          `${gatewayProductsUrl}/${productId}`,
          { method: 'DELETE', token: adminToken },
        );
        assert.equal(delProd.status, 200);
        assert.equal(delProd.json.data.deleted, true);

        const publicGetDeleted = await requestJson<ApiErrorEnvelope>(
          `${gatewayProductsUrl}/${productId}`,
        );
        assert.equal(publicGetDeleted.status, 404);

        const prodDbRow = await productDb.queryRows<RowDataPacket[]>(
          'SELECT deleted_at, status FROM products WHERE id = ?',
          [productId],
        );
        assert.equal(prodDbRow.length, 1);
        assert.ok(prodDbRow[0].deleted_at !== null);
        assert.equal(prodDbRow[0].status, 'ARCHIVED');

        const historyCount = await productDb.queryRows<RowDataPacket[]>(
          'SELECT COUNT(*) AS cnt FROM product_price_history WHERE product_id = ?',
          [productId],
        );
        assert.ok(Number(historyCount[0].cnt) >= 5);

        const delCat = await requestJson<ApiSuccessEnvelope<{ deleted: boolean; id: number }>>(
          `${gatewayProductsUrl}/categories/${childCategoryId}`,
          { method: 'DELETE', token: adminToken },
        );
        assert.equal(delCat.status, 200);
        assert.equal(delCat.json.data.deleted, true);

        const getDeletedCat = await requestJson<ApiErrorEnvelope>(
          `${gatewayProductsUrl}/categories/${childCategoryId}`,
        );
        assert.equal(getDeletedCat.status, 404);
      },
    );
  } finally {
    if (createdProductIds.length > 0) {
      const ph = createdProductIds.map(() => '?').join(', ');
      await productDb.executeMutation(
        `DELETE FROM products WHERE id IN (${ph})`,
        createdProductIds,
      );
    }
    for (const catId of [...createdCategoryIds].reverse()) {
      await productDb.executeMutation('DELETE FROM product_categories WHERE id = ?', [catId]);
    }
    for (const email of createdEmails) {
      await authDb.executeMutation('DELETE FROM login_attempts WHERE identifier_hash = ?', [
        sha256Hex(email),
      ]);
      await authDb.executeMutation('DELETE FROM user_credentials WHERE email = ?', [email]);
    }
    await Promise.all([
      closeHttpServer(gatewayServer),
      closeHttpServer(productServer),
      closeHttpServer(authServer),
    ]);
    await Promise.all([productDb.close(), authDb.close()]);
  }
});
