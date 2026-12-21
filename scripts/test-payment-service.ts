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
  PaymentDto,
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
  createOrderDatabase,
  createOrderServiceApp,
} from '../backend/services/order-service/src/index.js';
import {
  computeVnpayHmacSha512,
  createPaymentDatabase,
  createPaymentServiceApp,
  readPaymentServiceConfig,
} from '../backend/services/payment-service/src/index.js';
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

test('Task 10 – Payment Service & API Gateway E2E Suite (CASH, BANK_TRANSFER, VNPAY HMAC-SHA512 IPN, Refunds, Order & Inventory Sync)', async (t) => {
  const authDb: IsolatedMysqlDatabase = createAuthDatabase();
  const userDb: IsolatedMysqlDatabase = createUserDatabase();
  const productDb: IsolatedMysqlDatabase = createProductDatabase();
  const invDb: IsolatedMysqlDatabase = createInventoryDatabase();
  const orderDb: IsolatedMysqlDatabase = createOrderDatabase();
  const paymentDb: IsolatedMysqlDatabase = createPaymentDatabase();

  const authConfig = readAuthServiceConfig();
  const jwtConfig = readJwtAuthConfig();
  const internalAuthConfig = readInternalServiceAuthConfig();
  const paymentConfig = readPaymentServiceConfig();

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

  const paymentServer = createPaymentServiceApp(paymentDb, {
    jwtConfig,
    config: { ...paymentConfig, orderServiceUrl: orderBaseUrl },
  }).listen(0);
  const paymentBaseUrl = `http://127.0.0.1:${(paymentServer.address() as AddressInfo).port}`;

  const gatewayServer = createGatewayApp({
    authServiceUrl: authBaseUrl,
    userServiceUrl: userBaseUrl,
    productServiceUrl: productBaseUrl,
    inventoryServiceUrl: invBaseUrl,
    orderServiceUrl: orderBaseUrl,
    paymentServiceUrl: paymentBaseUrl,
    jwt: jwtConfig,
  }).listen(0);
  const gatewayBase = `http://127.0.0.1:${(gatewayServer.address() as AddressInfo).port}/api/v1`;

  const runId = randomUUID().slice(0, 8).toLowerCase();
  const runUpper = runId.toUpperCase();
  const sku = `PAY-${runUpper}-1L`;
  const custAEmail = `pay.custa.${runId}@cleanhome.test`;
  const custBEmail = `pay.custb.${runId}@cleanhome.test`;
  const adminEmail = `pay.admin.${runId}@cleanhome.test`;
  const createdEmails = [custAEmail, custBEmail, adminEmail];
  const createdUserIds: number[] = [];
  const createdProductCatIds: number[] = [];
  const createdProductIds: number[] = [];
  const createdOrderIds: number[] = [];
  const createdPaymentIds: number[] = [];

  let custAToken = '';
  let custBToken = '';
  let adminToken = '';
  let addrId = 0;
  let productId = 0;
  let variantId = 0;

  async function createTestProductOrder(idemSuffix: string, qty = 1): Promise<number> {
    const res = await requestJson<ApiSuccessEnvelope<ProductOrderDto>>(
      `${gatewayBase}/orders/products`,
      {
        method: 'POST',
        token: custAToken,
        idempotencyKey: `pay-ord-${idemSuffix}-${runId}`,
        body: { addressId: addrId, items: [{ productId, variantId, quantity: qty }] },
      },
    );
    assert.equal(res.status, 201);
    createdOrderIds.push(res.json.data.id);
    return res.json.data.id;
  }

  try {
    const regA = await requestJson<ApiSuccessEnvelope<{ user: AuthUserDto }>>(
      `${gatewayBase}/auth/register`,
      { method: 'POST', body: { email: custAEmail, password: 'CustAPass123' } },
    );
    const regB = await requestJson<ApiSuccessEnvelope<{ user: AuthUserDto }>>(
      `${gatewayBase}/auth/register`,
      { method: 'POST', body: { email: custBEmail, password: 'CustBPass123' } },
    );
    createdUserIds.push(regA.json.data.user.id, regB.json.data.user.id);

    const roles = await authDb.queryRows<RowDataPacket[]>('SELECT id, code FROM roles');
    const roleMap = new Map(roles.map((r) => [String(r.code), Number(r.id)]));
    const adminHash = await hashPasswordBcrypt('AdminPass123', authConfig.bcryptSaltRounds);
    await authDb.executeMutation(
      `INSERT INTO user_credentials (email, password_hash, password_algo, role_id, account_status)
       VALUES (?, ?, 'bcrypt', ?, 'ACTIVE')`,
      [adminEmail, adminHash, roleMap.get('ADMIN')!],
    );

    const [lA, lB, lAdm] = await Promise.all([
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
        body: { email: adminEmail, password: 'AdminPass123' },
      }),
    ]);
    custAToken = lA.json.data.accessToken;
    custBToken = lB.json.data.accessToken;
    adminToken = lAdm.json.data.accessToken;
    createdUserIds.push(lAdm.json.data.user.id);

    const addrRes = await requestJson<ApiSuccessEnvelope<UserAddressDto>>(
      `${gatewayBase}/users/me/addresses`,
      {
        method: 'POST',
        token: custAToken,
        body: {
          recipientName: 'Khách Thanh Toán',
          phone: '0905556667',
          province: 'TP.HCM',
          district: 'Quận 1',
          ward: 'Bến Nghé',
          streetAddress: '100 Lê Lợi',
        },
      },
    );
    addrId = addrRes.json.data.id;

    const pCat = await requestJson<ApiSuccessEnvelope<ProductCategoryDto>>(
      `${gatewayBase}/products/categories`,
      {
        method: 'POST',
        token: adminToken,
        body: { code: `PAYC-${runUpper}`, slug: `payc-${runId}`, name: `Cat ${runId}` },
      },
    );
    createdProductCatIds.push(pCat.json.data.id);

    const prd = await requestJson<ApiSuccessEnvelope<ProductDto>>(`${gatewayBase}/products`, {
      method: 'POST',
      token: adminToken,
      body: {
        categoryId: pCat.json.data.id,
        sku: `PAYP-${runUpper}`,
        slug: `payp-${runId}`,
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
        body: { sku, variantName: 'Chai 1L', price: '150000.00' },
      },
    );
    variantId = vRes.json.data.id;

    await requestJson<ApiSuccessEnvelope<InventoryItemDto>>(`${gatewayBase}/inventory/stock-in`, {
      method: 'POST',
      token: adminToken,
      body: { sku, quantity: 20, productId, variantId },
    });

    await t.test(
      '1. Validation: reject spoofed amount, unowned order & cancelled order',
      async () => {
        const orderId = await createTestProductOrder('val', 1);

        const spoofAmount = await requestJson<ApiErrorEnvelope>(`${gatewayBase}/payments`, {
          method: 'POST',
          token: custAToken,
          idempotencyKey: `pay-spoof-${runId}`,
          body: { orderId, orderType: 'PRODUCT_ORDER', method: 'CASH', amount: 1 },
        });
        assert.equal(spoofAmount.status, 400);

        const unowned = await requestJson<ApiErrorEnvelope>(`${gatewayBase}/payments`, {
          method: 'POST',
          token: custBToken,
          idempotencyKey: `pay-unown-${runId}`,
          body: { orderId, orderType: 'PRODUCT_ORDER', method: 'CASH' },
        });
        assert.equal(unowned.status, 404);

        await requestJson(`${gatewayBase}/orders/products/${orderId}/cancel`, {
          method: 'PATCH',
          token: custAToken,
          body: { reason: 'Cancel before pay' },
        });
        const cancelledPay = await requestJson<ApiErrorEnvelope>(`${gatewayBase}/payments`, {
          method: 'POST',
          token: custAToken,
          idempotencyKey: `pay-canc-${runId}`,
          body: { orderId, orderType: 'PRODUCT_ORDER', method: 'CASH' },
        });
        assert.equal(cancelledPay.status, 400);
        assert.equal(cancelledPay.json.error.code, 'ORDER_CANCELLED');
      },
    );

    await t.test('2. CASH payment: create, idempotency, confirm & prevent duplicate', async () => {
      const orderId = await createTestProductOrder('cash', 1);

      const createRes = await requestJson<ApiSuccessEnvelope<PaymentDto>>(
        `${gatewayBase}/payments`,
        {
          method: 'POST',
          token: custAToken,
          idempotencyKey: `pay-cash-${runId}`,
          body: { orderId, orderType: 'PRODUCT_ORDER', method: 'CASH' },
        },
      );
      assert.equal(createRes.status, 201);
      const paymentId = createRes.json.data.id;
      createdPaymentIds.push(paymentId);
      assert.equal(createRes.json.data.status, 'PENDING');
      assert.equal(createRes.json.data.amount, '150000.00');

      const replay = await requestJson<ApiSuccessEnvelope<PaymentDto>>(`${gatewayBase}/payments`, {
        method: 'POST',
        token: custAToken,
        idempotencyKey: `pay-cash-${runId}`,
        body: { orderId, orderType: 'PRODUCT_ORDER', method: 'CASH' },
      });
      assert.equal(replay.status, 200);
      assert.equal(replay.json.data.id, paymentId);

      const confirm = await requestJson<ApiSuccessEnvelope<PaymentDto>>(
        `${gatewayBase}/payments/admin/${paymentId}/confirm-cash`,
        { method: 'PATCH', token: adminToken, body: { note: 'Đã thu tiền mặt' } },
      );
      assert.equal(confirm.status, 200);
      assert.equal(confirm.json.data.status, 'SUCCESS');

      const dupConfirm = await requestJson<ApiErrorEnvelope>(
        `${gatewayBase}/payments/admin/${paymentId}/confirm-cash`,
        { method: 'PATCH', token: adminToken },
      );
      assert.equal(dupConfirm.status, 409);
    });

    await t.test('3. BANK_TRANSFER: create instructions, confirm & reject', async () => {
      const order1Id = await createTestProductOrder('bt1', 1);
      const bt1 = await requestJson<ApiSuccessEnvelope<PaymentDto>>(`${gatewayBase}/payments`, {
        method: 'POST',
        token: custAToken,
        idempotencyKey: `pay-bt1-${runId}`,
        body: { orderId: order1Id, orderType: 'PRODUCT_ORDER', method: 'BANK_TRANSFER' },
      });
      assert.equal(bt1.status, 201);
      createdPaymentIds.push(bt1.json.data.id);
      assert.ok(bt1.json.data.bankTransfer?.reference);

      const confirmBt = await requestJson<ApiSuccessEnvelope<PaymentDto>>(
        `${gatewayBase}/payments/admin/${bt1.json.data.id}/confirm-transfer`,
        {
          method: 'PATCH',
          token: adminToken,
          body: { bankTransactionNo: `VCB-${runUpper}` },
        },
      );
      assert.equal(confirmBt.status, 200);
      assert.equal(confirmBt.json.data.status, 'SUCCESS');

      const order2Id = await createTestProductOrder('bt2', 1);
      const bt2 = await requestJson<ApiSuccessEnvelope<PaymentDto>>(`${gatewayBase}/payments`, {
        method: 'POST',
        token: custAToken,
        idempotencyKey: `pay-bt2-${runId}`,
        body: { orderId: order2Id, orderType: 'PRODUCT_ORDER', method: 'BANK_TRANSFER' },
      });
      createdPaymentIds.push(bt2.json.data.id);

      const rejectBt = await requestJson<ApiSuccessEnvelope<PaymentDto>>(
        `${gatewayBase}/payments/admin/${bt2.json.data.id}/reject-transfer`,
        {
          method: 'PATCH',
          token: adminToken,
          body: { reason: 'Không tìm thấy giao dịch sao kê' },
        },
      );
      assert.equal(rejectBt.status, 200);
      assert.equal(rejectBt.json.data.status, 'FAILED');
    });

    await t.test(
      '4. VNPAY: URL generation, IPN HMAC-SHA512 verification, Order & Inventory sync, duplicate IPN & Refunds',
      async () => {
        const orderId = await createTestProductOrder('vnp', 2); // 2 * 150,000 = 300,000.00
        const vnpRes = await requestJson<ApiSuccessEnvelope<PaymentDto>>(
          `${gatewayBase}/payments`,
          {
            method: 'POST',
            token: custAToken,
            idempotencyKey: `pay-vnp-${runId}`,
            body: { orderId, orderType: 'PRODUCT_ORDER', method: 'VNPAY' },
          },
        );
        assert.equal(vnpRes.status, 201);
        const paymentId = vnpRes.json.data.id;
        createdPaymentIds.push(paymentId);
        const txnRef = vnpRes.json.data.transactionRef!;
        assert.ok(vnpRes.json.data.paymentUrl?.includes('vnp_SecureHash='));

        // Invalid signature -> RspCode 97
        const badSig = await requestJson<{ RspCode: string }>(
          `${gatewayBase}/payments/vnpay/ipn?vnp_TxnRef=${txnRef}&vnp_Amount=30000000&vnp_ResponseCode=00&vnp_SecureHash=${'a'.repeat(128)}`,
        );
        assert.equal(badSig.json.RspCode, '97');

        // Helper to sign valid VNPay query
        const signQuery = (params: Record<string, string>) => {
          const sorted = Object.keys(params)
            .sort()
            .map(
              (k) =>
                `${encodeURIComponent(k)}=${encodeURIComponent(params[k]).replace(/%20/g, '+')}`,
            )
            .join('&');
          const hash = computeVnpayHmacSha512(paymentConfig.vnpayHashSecret, sorted);
          return `${sorted}&vnp_SecureHash=${hash}`;
        };

        // Wrong amount -> RspCode 04
        const badAmtQ = signQuery({
          vnp_TxnRef: txnRef,
          vnp_Amount: '100000',
          vnp_ResponseCode: '00',
          vnp_TransactionStatus: '00',
          vnp_TransactionNo: `VNP1-${runUpper}`,
        });
        const badAmtRes = await requestJson<{ RspCode: string }>(
          `${gatewayBase}/payments/vnpay/ipn?${badAmtQ}`,
        );
        assert.equal(badAmtRes.json.RspCode, '04');

        // Valid IPN -> RspCode 00 + Order CONFIRMED + Inventory committed
        const validQ = signQuery({
          vnp_TxnRef: txnRef,
          vnp_Amount: '30000000',
          vnp_ResponseCode: '00',
          vnp_TransactionStatus: '00',
          vnp_TransactionNo: `VNP2-${runUpper}`,
        });
        const okIpn = await requestJson<{ RspCode: string }>(
          `${gatewayBase}/payments/vnpay/ipn?${validQ}`,
        );
        assert.equal(okIpn.json.RspCode, '00');

        // Duplicate IPN -> RspCode 02
        const dupIpn = await requestJson<{ RspCode: string }>(
          `${gatewayBase}/payments/vnpay/ipn?${validQ}`,
        );
        assert.equal(dupIpn.json.RspCode, '02');

        // Order is PAID & CONFIRMED
        const ordAfter = await requestJson<ApiSuccessEnvelope<ProductOrderDto>>(
          `${gatewayBase}/orders/products/${orderId}`,
          { token: custAToken },
        );
        assert.equal(ordAfter.json.data.paymentStatus, 'PAID');
        assert.equal(ordAfter.json.data.orderStatus, 'CONFIRMED');

        // Partial refund 100,000 -> PARTIALLY_REFUNDED
        const r1 = await requestJson<ApiSuccessEnvelope<PaymentDto>>(
          `${gatewayBase}/payments/admin/${paymentId}/refunds`,
          {
            method: 'POST',
            token: adminToken,
            idempotencyKey: `rfd1-${runId}`,
            body: { amount: 100000, reason: 'Hoàn một phần' },
          },
        );
        assert.equal(r1.status, 201);
        assert.equal(r1.json.data.status, 'PARTIALLY_REFUNDED');
        assert.equal(r1.json.data.refundedAmount, '100000.00');

        // Over-refund 250,000 -> 400
        const overRefund = await requestJson<ApiErrorEnvelope>(
          `${gatewayBase}/payments/admin/${paymentId}/refunds`,
          {
            method: 'POST',
            token: adminToken,
            idempotencyKey: `rfd-over-${runId}`,
            body: { amount: 250000, reason: 'Vượt mức' },
          },
        );
        assert.equal(overRefund.status, 400);

        // Remaining refund 200,000 -> REFUNDED
        const r2 = await requestJson<ApiSuccessEnvelope<PaymentDto>>(
          `${gatewayBase}/payments/admin/${paymentId}/refunds`,
          {
            method: 'POST',
            token: adminToken,
            idempotencyKey: `rfd2-${runId}`,
            body: { amount: 200000, reason: 'Hoàn phần còn lại' },
          },
        );
        assert.equal(r2.status, 201);
        assert.equal(r2.json.data.status, 'REFUNDED');
      },
    );
  } finally {
    if (createdPaymentIds.length > 0) {
      const ph = createdPaymentIds.map(() => '?').join(', ');
      await paymentDb.executeMutation(
        `DELETE FROM payment_refunds WHERE payment_id IN (${ph})`,
        createdPaymentIds,
      );
      await paymentDb.executeMutation(
        `DELETE FROM payment_reconciliations WHERE payment_id IN (${ph})`,
        createdPaymentIds,
      );
      await paymentDb.executeMutation(
        `DELETE FROM payment_callbacks WHERE payment_id IN (${ph})`,
        createdPaymentIds,
      );
      await paymentDb.executeMutation(
        `DELETE FROM payment_transactions WHERE payment_id IN (${ph})`,
        createdPaymentIds,
      );
      await paymentDb.executeMutation(
        `DELETE FROM payments WHERE id IN (${ph})`,
        createdPaymentIds,
      );
    }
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
      closeHttpServer(paymentServer),
      closeHttpServer(orderServer),
      closeHttpServer(invServer),
      closeHttpServer(productServer),
      closeHttpServer(userServer),
      closeHttpServer(authServer),
    ]);
    await Promise.all([
      paymentDb.close(),
      orderDb.close(),
      invDb.close(),
      productDb.close(),
      userDb.close(),
      authDb.close(),
    ]);
  }
});
