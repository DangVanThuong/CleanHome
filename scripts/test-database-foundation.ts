import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import {
  AppHttpError,
  IsolatedMysqlDatabase,
  type RowDataPacket,
  loadMonorepoEnv,
  readServiceDatabaseConfig,
} from '@cleanhome/shared';
import {
  AUTH_OWNED_TABLES,
  createAuthDatabase,
} from '../backend/services/auth-service/src/database.js';
import { createAuthServiceApp } from '../backend/services/auth-service/src/index.js';
import {
  USER_OWNED_TABLES,
  createUserDatabase,
} from '../backend/services/user-service/src/database.js';
import {
  CATALOG_OWNED_TABLES,
  createCatalogDatabase,
} from '../backend/services/catalog-service/src/database.js';
import {
  PRODUCT_OWNED_TABLES,
  createProductDatabase,
} from '../backend/services/product-service/src/database.js';
import {
  ORDER_OWNED_TABLES,
  createOrderDatabase,
} from '../backend/services/order-service/src/database.js';
import {
  STAFF_OWNED_TABLES,
  createStaffDatabase,
} from '../backend/services/staff-service/src/database.js';
import {
  INVENTORY_OWNED_TABLES,
  InventoryFoundationRepository,
  createInventoryDatabase,
} from '../backend/services/inventory-service/src/index.js';
import {
  PAYMENT_OWNED_TABLES,
  PaymentFoundationRepository,
  createPaymentDatabase,
} from '../backend/services/payment-service/src/index.js';

process.env.CLEANHOME_IMPORT_ONLY = '1';
loadMonorepoEnv();

interface ServiceSuiteTarget {
  name: string;
  expectedSchema: string;
  expectedTables: readonly string[];
  createDb: () => IsolatedMysqlDatabase;
}

const SERVICE_TARGETS: ServiceSuiteTarget[] = [
  {
    name: 'auth-service',
    expectedSchema: 'cleanhome_auth',
    expectedTables: AUTH_OWNED_TABLES,
    createDb: createAuthDatabase,
  },
  {
    name: 'user-service',
    expectedSchema: 'cleanhome_user',
    expectedTables: USER_OWNED_TABLES,
    createDb: createUserDatabase,
  },
  {
    name: 'catalog-service',
    expectedSchema: 'cleanhome_catalog',
    expectedTables: CATALOG_OWNED_TABLES,
    createDb: createCatalogDatabase,
  },
  {
    name: 'product-service',
    expectedSchema: 'cleanhome_product',
    expectedTables: PRODUCT_OWNED_TABLES,
    createDb: createProductDatabase,
  },
  {
    name: 'order-service',
    expectedSchema: 'cleanhome_order',
    expectedTables: ORDER_OWNED_TABLES,
    createDb: createOrderDatabase,
  },
  {
    name: 'staff-service',
    expectedSchema: 'cleanhome_staff',
    expectedTables: STAFF_OWNED_TABLES,
    createDb: createStaffDatabase,
  },
  {
    name: 'inventory-service',
    expectedSchema: 'cleanhome_inventory',
    expectedTables: INVENTORY_OWNED_TABLES,
    createDb: createInventoryDatabase,
  },
  {
    name: 'payment-service',
    expectedSchema: 'cleanhome_payment',
    expectedTables: PAYMENT_OWNED_TABLES,
    createDb: createPaymentDatabase,
  },
];

test('1. Database Schemas, Tables, PKs, Intra-Schema FKs, Indexes, Uniques & Migration History', async () => {
  let totalDomainTables = 0;

  for (const target of SERVICE_TARGETS) {
    const db = target.createDb();
    try {
      const health = await db.checkHealth();
      assert.equal(
        health.status,
        'up',
        `Expected ${target.name} (${target.expectedSchema}) health status to be 'up', got '${health.status}' (${health.message ?? ''})`,
      );
      assert.equal(health.schema, target.expectedSchema);
      assert.equal(health.verifiedTables, target.expectedTables.length);
      assert.ok((health.appliedMigrations ?? 0) >= 1);

      // Verify schema charset & engine
      const tables = await db.queryRows<RowDataPacket[]>(
        `SELECT TABLE_NAME, ENGINE, TABLE_COLLATION
         FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'`,
      );
      const tableMap = new Map(tables.map((row) => [String(row.TABLE_NAME), row]));

      for (const expectedTable of target.expectedTables) {
        assert.ok(
          tableMap.has(expectedTable),
          `Missing expected table "${expectedTable}" in schema "${target.expectedSchema}"`,
        );
        const meta = tableMap.get(expectedTable)!;
        assert.equal(meta.ENGINE, 'InnoDB');
        assert.ok(String(meta.TABLE_COLLATION).startsWith('utf8mb4_'));
      }
      totalDomainTables += target.expectedTables.length;

      // Verify EVERY table in the schema has a PRIMARY KEY
      const pkRows = await db.queryRows<RowDataPacket[]>(
        `SELECT TABLE_NAME
         FROM information_schema.TABLE_CONSTRAINTS
         WHERE TABLE_SCHEMA = DATABASE() AND CONSTRAINT_TYPE = 'PRIMARY KEY'`,
      );
      const pkSet = new Set(pkRows.map((row) => String(row.TABLE_NAME)));
      for (const expectedTable of [...target.expectedTables, 'schema_migrations']) {
        assert.ok(
          pkSet.has(expectedTable),
          `Table "${target.expectedSchema}.${expectedTable}" is missing a PRIMARY KEY`,
        );
      }

      // Verify Foreign Keys strictly reference tables within the SAME schema (0 cross-schema FKs)
      const fkRows = await db.queryRows<RowDataPacket[]>(
        `SELECT CONSTRAINT_NAME, TABLE_NAME, REFERENCED_TABLE_SCHEMA, REFERENCED_TABLE_NAME
         FROM information_schema.KEY_COLUMN_USAGE
         WHERE TABLE_SCHEMA = DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL`,
      );
      for (const fk of fkRows) {
        assert.equal(
          String(fk.REFERENCED_TABLE_SCHEMA),
          target.expectedSchema,
          `Cross-database Foreign Key violation detected: ${fk.CONSTRAINT_NAME} references ${fk.REFERENCED_TABLE_SCHEMA}`,
        );
      }

      // Verify Indexes & Unique Constraints exist beyond PRIMARY KEY
      const idxRows = await db.queryRows<RowDataPacket[]>(
        `SELECT DISTINCT TABLE_NAME, INDEX_NAME, NON_UNIQUE
         FROM information_schema.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND INDEX_NAME <> 'PRIMARY'`,
      );
      assert.ok(
        idxRows.length >= target.expectedTables.length,
        `Expected secondary/unique indexes in ${target.expectedSchema}, found ${idxRows.length}`,
      );
      assert.ok(
        idxRows.some((row) => Number(row.NON_UNIQUE) === 0),
        `Expected UNIQUE constraints in ${target.expectedSchema}`,
      );
    } finally {
      await db.close();
    }
  }

  assert.equal(totalDomainTables, 55, 'Expected 55 domain tables across 8 isolated schemas');
});

test('2. Security Invariants: Hashed Passwords in Auth & Zero Password Columns in User Service', async () => {
  const authDb = createAuthDatabase();
  const userDb = createUserDatabase();
  const productDb = createProductDatabase();

  try {
    const creds = await authDb.queryRows<RowDataPacket[]>(
      'SELECT email, password_hash, password_algo FROM user_credentials',
    );
    assert.ok(creds.length >= 3, 'Expected seeded credentials in cleanhome_auth');
    for (const cred of creds) {
      const algo = String(cred.password_algo);
      const hash = String(cred.password_hash);
      assert.ok(['bcrypt', 'scrypt'].includes(algo), `Unexpected password_algo "${algo}"`);
      if (algo === 'bcrypt') {
        assert.ok(hash.startsWith('$2'), `Credential for ${cred.email} is not hashed with bcrypt`);
      } else {
        assert.ok(
          hash.startsWith('scrypt$'),
          `Credential for ${cred.email} is not hashed with scrypt`,
        );
      }
    }

    const userCols = await userDb.queryRows<RowDataPacket[]>(
      `SELECT COLUMN_NAME
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND COLUMN_NAME LIKE '%password%'`,
    );
    assert.equal(
      userCols.length,
      0,
      'cleanhome_user must NEVER store password or password_hash columns',
    );

    const productStockCols = await productDb.queryRows<RowDataPacket[]>(
      `SELECT COLUMN_NAME
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME IN ('products', 'product_variants')
         AND COLUMN_NAME IN ('stock', 'on_hand_qty', 'reserved_qty', 'available_qty')`,
    );
    assert.equal(
      productStockCols.length,
      0,
      'cleanhome_product must NEVER manage stock quantity columns directly',
    );
  } finally {
    await Promise.all([authDb.close(), userDb.close(), productDb.close()]);
  }
});

test('3. Cross-Service Database Isolation: Service MySQL Accounts Cannot Read Other Schemas', async () => {
  const orderDb = createOrderDatabase();
  const productDb = createProductDatabase();
  const paymentDb = createPaymentDatabase();

  try {
    await assert.rejects(
      () => orderDb.queryRows('SELECT * FROM cleanhome_auth.user_credentials LIMIT 1'),
      (err: unknown) => {
        const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
        return code === 'ER_TABLEACCESS_DENIED_ERROR' || code === 'ER_DBACCESS_DENIED_ERROR';
      },
      'order-service user must be denied access to cleanhome_auth',
    );

    await assert.rejects(
      () => productDb.queryRows('SELECT * FROM cleanhome_inventory.inventory_items LIMIT 1'),
      (err: unknown) => {
        const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
        return code === 'ER_TABLEACCESS_DENIED_ERROR' || code === 'ER_DBACCESS_DENIED_ERROR';
      },
      'product-service user must be denied access to cleanhome_inventory',
    );

    await assert.rejects(
      () => paymentDb.queryRows('SELECT * FROM cleanhome_order.product_orders LIMIT 1'),
      (err: unknown) => {
        const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
        return code === 'ER_TABLEACCESS_DENIED_ERROR' || code === 'ER_DBACCESS_DENIED_ERROR';
      },
      'payment-service user must be denied access to cleanhome_order',
    );
  } finally {
    await Promise.all([orderDb.close(), productDb.close(), paymentDb.close()]);
  }
});

test('4. Microservice Health Endpoints (/health/live, /health/ready, /health) & Pool Shutdown', async () => {
  const authDb = createAuthDatabase();
  const app = createAuthServiceApp(authDb);
  const server = app.listen(0);

  try {
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    const liveRes = await fetch(`${baseUrl}/health/live`);
    assert.equal(liveRes.status, 200);
    const liveJson = (await liveRes.json()) as { data: { applicationStatus: string } };
    assert.equal(liveJson.data.applicationStatus, 'alive');

    const readyRes = await fetch(`${baseUrl}/health/ready`);
    assert.equal(readyRes.status, 200);
    const readyJson = (await readyRes.json()) as {
      data: { ready: boolean; database: { status: string; schema: string } };
    };
    assert.equal(readyJson.data.ready, true);
    assert.equal(readyJson.data.database.status, 'up');
    assert.equal(readyJson.data.database.schema, 'cleanhome_auth');

    // Close the pool and verify /health/live stays 200 while /health/ready becomes 503
    await authDb.close();
    assert.equal(authDb.isPoolClosed, true);

    const liveAfterClose = await fetch(`${baseUrl}/health/live`);
    assert.equal(liveAfterClose.status, 200);

    const readyAfterClose = await fetch(`${baseUrl}/health/ready`);
    assert.equal(readyAfterClose.status, 503);
    const readyAfterJson = (await readyAfterClose.json()) as {
      data: { ready: boolean; status: string; database: { status: string; poolClosed: boolean } };
    };
    assert.equal(readyAfterJson.data.ready, false);
    assert.equal(readyAfterJson.data.status, 'degraded');
    assert.equal(readyAfterJson.data.database.status, 'down');
    assert.equal(readyAfterJson.data.database.poolClosed, true);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (!authDb.isPoolClosed) {
      await authDb.close();
    }
  }

  // Also verify unreachable DB does not crash service and reports 503 on /health/ready
  const unreachableConfig = {
    ...readServiceDatabaseConfig('AUTH', 'cleanhome_auth'),
    port: 65099,
  };
  const badDb = new IsolatedMysqlDatabase(unreachableConfig, { expectedTables: AUTH_OWNED_TABLES });
  const badHealth = await badDb.checkHealth();
  assert.equal(badHealth.status, 'down');
  await badDb.close();
});

test('5. Inventory Service: Inbound, Outbound, Reserve, Release & Concurrent Anti-Overselling', async () => {
  const invDb = createInventoryDatabase();
  const repo = new InventoryFoundationRepository(invDb);
  const testSku = `TEST-SKU-${randomUUID().slice(0, 8).toUpperCase()}`;

  try {
    // 5.1 Inbound 10 units -> onHand=10, reserved=0, available=10
    const afterInbound = await repo.recordInboundStock({
      warehouseCode: 'WH-HCM-01',
      sku: testSku,
      productId: 9901,
      variantId: 9901,
      quantity: 10,
      idempotencyKey: `in-${testSku}`,
      referenceType: 'TEST_SUITE',
      referenceId: testSku,
      actorUserId: 1,
      note: 'Test inbound 10 units',
    });
    assert.equal(afterInbound.onHandQty, 10);
    assert.equal(afterInbound.reservedQty, 0);
    assert.equal(afterInbound.availableQty, 10);

    // 5.2 Outbound 3 units -> onHand=7, reserved=0, available=7
    const afterOutbound = await repo.recordOutboundStock({
      warehouseCode: 'WH-HCM-01',
      sku: testSku,
      productId: 9901,
      variantId: 9901,
      quantity: 3,
      idempotencyKey: `out-${testSku}`,
      referenceType: 'TEST_SUITE',
      referenceId: testSku,
      actorUserId: 1,
      note: 'Test outbound 3 units',
    });
    assert.equal(afterOutbound.onHandQty, 7);
    assert.equal(afterOutbound.reservedQty, 0);
    assert.equal(afterOutbound.availableQty, 7);

    // 5.3 Reserve 4 units -> onHand=7, reserved=4, available=3
    const reservation1 = await repo.reserveStockForCheckout({
      warehouseCode: 'WH-HCM-01',
      sku: testSku,
      quantity: 4,
      idempotencyKey: `rsv1-${testSku}`,
      productOrderCode: `PRO-T1-${testSku.slice(-4)}`,
      customerId: 3,
    });
    assert.equal(reservation1.status, 'RESERVED');
    assert.equal(reservation1.stock.onHandQty, 7);
    assert.equal(reservation1.stock.reservedQty, 4);
    assert.equal(reservation1.stock.availableQty, 3);

    // 5.4 Release the 4 units -> onHand=7, reserved=0, available=7
    const released1 = await repo.releaseReservation(
      reservation1.reservationCode,
      'Order cancelled during test',
    );
    assert.equal(released1.status, 'RELEASED');
    assert.equal(released1.stock.onHandQty, 7);
    assert.equal(released1.stock.reservedQty, 0);
    assert.equal(released1.stock.availableQty, 7);

    // 5.5 Concurrent purchases: 2 simultaneous checkouts each requesting 5 units when only 7 are available!
    const concurrentResults = await Promise.allSettled([
      repo.reserveStockForCheckout({
        warehouseCode: 'WH-HCM-01',
        sku: testSku,
        quantity: 5,
        idempotencyKey: `race-A-${testSku}`,
        productOrderCode: `PRO-RA-${testSku.slice(-4)}`,
        customerId: 3,
      }),
      repo.reserveStockForCheckout({
        warehouseCode: 'WH-HCM-01',
        sku: testSku,
        quantity: 5,
        idempotencyKey: `race-B-${testSku}`,
        productOrderCode: `PRO-RB-${testSku.slice(-4)}`,
        customerId: 3,
      }),
    ]);

    const fulfilled = concurrentResults.filter(
      (r): r is PromiseFulfilledResult<Awaited<ReturnType<typeof repo.reserveStockForCheckout>>> =>
        r.status === 'fulfilled',
    );
    const rejected = concurrentResults.filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    );

    assert.equal(fulfilled.length, 1, 'Exactly ONE concurrent checkout of 5 units must succeed');
    assert.equal(rejected.length, 1, 'Exactly ONE concurrent checkout of 5 units must be rejected');
    assert.ok(rejected[0].reason instanceof AppHttpError);
    assert.equal(rejected[0].reason.code, 'INSUFFICIENT_AVAILABLE_STOCK');

    const finalStock = await repo.getStockBySku('WH-HCM-01', testSku);
    assert.ok(finalStock);
    assert.equal(finalStock.onHandQty, 7);
    assert.equal(finalStock.reservedQty, 5);
    assert.equal(finalStock.availableQty, 2);

    // Cleanup test fixture rows cleanly in reverse FK order
    const itemId = finalStock.inventoryItemId;
    const txRows = await invDb.queryRows<RowDataPacket[]>(
      `SELECT DISTINCT inventory_transaction_id AS tx_id
       FROM stock_movements
       WHERE inventory_item_id = ?`,
      [itemId],
    );
    await invDb.executeMutation('DELETE FROM stock_reservations WHERE inventory_item_id = ?', [
      itemId,
    ]);
    await invDb.executeMutation('DELETE FROM stock_movements WHERE inventory_item_id = ?', [
      itemId,
    ]);
    for (const row of txRows) {
      await invDb.executeMutation('DELETE FROM inventory_transactions WHERE id = ?', [row.tx_id]);
    }
    await invDb.executeMutation('DELETE FROM inventory_items WHERE id = ?', [itemId]);
  } finally {
    await invDb.close();
  }
});

test('6. Payment Service: Pending Creation, CASH Confirm, BANK TRANSFER Reconcile, Duplicate VNPAY Callback & Anti-Double-Payment', async () => {
  const payDb = createPaymentDatabase();
  const repo = new PaymentFoundationRepository(payDb);
  const suffix = randomUUID().slice(0, 8).toUpperCase();
  const baseOrderId = Math.floor(900_000_000 + Math.random() * 90_000_000);
  const createdPaymentIds: number[] = [];

  try {
    // 6.1 Reject invalid dual-order link
    await assert.rejects(
      () =>
        repo.createPayment({
          idempotencyKey: `bad-link-${suffix}`,
          orderType: 'SERVICE_ORDER',
          serviceOrderId: baseOrderId,
          productOrderId: baseOrderId + 1,
          orderCodeSnapshot: `SVO-BAD-${suffix}`,
          customerId: 3,
          methodCode: 'CASH',
          amount: '240000.00',
        }),
      (err: unknown) => err instanceof AppHttpError && err.code === 'INVALID_ORDER_LINK',
    );

    // 6.2 CASH Payment starts PENDING (never PAID upon selection), confirms once, blocks double confirmation
    const cashCreated = await repo.createPayment({
      idempotencyKey: `cash-create-${suffix}`,
      orderType: 'SERVICE_ORDER',
      serviceOrderId: baseOrderId + 1,
      orderCodeSnapshot: `SVO-${suffix}`,
      customerId: 3,
      methodCode: 'CASH',
      amount: '240000.00',
    });
    createdPaymentIds.push(cashCreated.payment.id);
    assert.equal(cashCreated.payment.paymentStatus, 'PENDING');
    assert.equal(cashCreated.payment.paidAmount, '0.00');
    assert.equal(cashCreated.payment.paidAt, null);

    const cashConfirmed = await repo.confirmCashPayment({
      paymentCode: cashCreated.payment.paymentCode,
      verifiedAmount: '240000.00',
      externalReference: `CASH-RCPT-${suffix}`,
      verifiedByUserId: 1,
      idempotencyKey: `cash-confirm-${suffix}`,
    });
    assert.equal(cashConfirmed.paymentStatus, 'PAID');
    assert.equal(cashConfirmed.paidAmount, '240000.00');
    assert.ok(cashConfirmed.paidAt instanceof Date);

    await assert.rejects(
      () =>
        repo.confirmCashPayment({
          paymentCode: cashCreated.payment.paymentCode,
          verifiedAmount: '240000.00',
          externalReference: `CASH-RCPT-DUP-${suffix}`,
          verifiedByUserId: 1,
          idempotencyKey: `cash-confirm-2-${suffix}`,
        }),
      (err: unknown) => err instanceof AppHttpError && err.code === 'PAYMENT_ALREADY_PAID',
    );

    // 6.3 BANK_TRANSFER starts AWAITING_VERIFICATION, reconciles once, blocks second payment
    const bankCreated = await repo.createPayment({
      idempotencyKey: `bank-create-${suffix}`,
      orderType: 'PRODUCT_ORDER',
      productOrderId: baseOrderId + 2,
      orderCodeSnapshot: `PRO-B-${suffix}`,
      customerId: 3,
      methodCode: 'BANK_TRANSFER',
      amount: '349000.00',
    });
    createdPaymentIds.push(bankCreated.payment.id);
    assert.equal(bankCreated.payment.paymentStatus, 'AWAITING_VERIFICATION');
    assert.equal(bankCreated.payment.paidAmount, '0.00');
    assert.ok(bankCreated.payment.bankTransferReference);

    const bankReconciled = await repo.reconcileBankTransfer({
      paymentCode: bankCreated.payment.paymentCode,
      verifiedAmount: '349000.00',
      externalReference: `VCB-STMT-${suffix}`,
      verifiedByUserId: 1,
      idempotencyKey: `bank-recon-${suffix}`,
    });
    assert.equal(bankReconciled.paymentStatus, 'PAID');
    assert.equal(bankReconciled.paidAmount, '349000.00');

    await assert.rejects(
      () =>
        repo.reconcileBankTransfer({
          paymentCode: bankCreated.payment.paymentCode,
          verifiedAmount: '349000.00',
          externalReference: `VCB-STMT-2-${suffix}`,
          verifiedByUserId: 1,
          idempotencyKey: `bank-recon-2-${suffix}`,
        }),
      (err: unknown) => err instanceof AppHttpError && err.code === 'PAYMENT_ALREADY_PAID',
    );

    // 6.4 VNPAY starts PENDING, rejects invalid signature & RETURN_URL settlement, applies IPN once & deduplicates repeats
    const vnpCreated = await repo.createPayment({
      idempotencyKey: `vnp-create-${suffix}`,
      orderType: 'PRODUCT_ORDER',
      productOrderId: baseOrderId + 3,
      orderCodeSnapshot: `PRO-V-${suffix}`,
      customerId: 3,
      methodCode: 'VNPAY',
      amount: '178000.00',
    });
    createdPaymentIds.push(vnpCreated.payment.id);
    assert.equal(vnpCreated.payment.paymentStatus, 'PENDING');
    assert.ok(vnpCreated.gatewayTxnRef);

    // Forged signature callback must not mark PAID
    const badSig = await repo.processVnpayCallback({
      txnRef: vnpCreated.gatewayTxnRef,
      providerTransactionNo: `VNP999${suffix}`,
      amount: '178000.00',
      responseCode: '00',
      signatureValid: false,
      callbackChannel: 'IPN',
      rawPayload: { vnp_TxnRef: vnpCreated.gatewayTxnRef, forged: true },
    });
    assert.equal(badSig.outcome, 'REJECTED_SIGNATURE');
    assert.equal(badSig.payment?.paymentStatus, 'PENDING');

    // Browser RETURN_URL alone must never mark PAID
    const returnOnly = await repo.processVnpayCallback({
      txnRef: vnpCreated.gatewayTxnRef,
      providerTransactionNo: `VNP100${suffix}`,
      amount: '178000.00',
      responseCode: '00',
      signatureValid: true,
      callbackChannel: 'RETURN_URL',
      rawPayload: { vnp_TxnRef: vnpCreated.gatewayTxnRef, channel: 'browser' },
    });
    assert.equal(returnOnly.outcome, 'REJECTED_STATE');
    assert.equal(returnOnly.payment?.paymentStatus, 'PENDING');

    // Duplicate concurrent server-side IPN callbacks: one APPLIED, one DUPLICATE_IGNORED
    const ipnPayload = {
      txnRef: vnpCreated.gatewayTxnRef,
      providerTransactionNo: `VNP100${suffix}`,
      amount: '178000.00',
      responseCode: '00',
      signatureValid: true,
      callbackChannel: 'IPN' as const,
      rawPayload: {
        vnp_TxnRef: vnpCreated.gatewayTxnRef,
        vnp_TransactionNo: `VNP100${suffix}`,
        vnp_ResponseCode: '00',
      },
    };

    const [cb1, cb2] = await Promise.all([
      repo.processVnpayCallback(ipnPayload),
      repo.processVnpayCallback(ipnPayload),
    ]);
    const outcomes = [cb1.outcome, cb2.outcome].sort();
    assert.deepEqual(outcomes, ['APPLIED', 'DUPLICATE_IGNORED']);

    // Sequential third duplicate callback
    const cb3 = await repo.processVnpayCallback(ipnPayload);
    assert.equal(cb3.outcome, 'DUPLICATE_IGNORED');
    assert.equal(cb3.payment?.paymentStatus, 'PAID');
    assert.equal(cb3.payment?.paidAmount, '178000.00');
    assert.equal(cb3.payment?.version, 2, 'Payment version must increment only once to PAID');

    // Cleanup test payment records in reverse FK order
    for (const paymentId of createdPaymentIds) {
      await payDb.executeMutation('DELETE FROM payment_reconciliations WHERE payment_id = ?', [
        paymentId,
      ]);
      await payDb.executeMutation('DELETE FROM payment_callbacks WHERE payment_id = ?', [
        paymentId,
      ]);
      await payDb.executeMutation('DELETE FROM payment_transactions WHERE payment_id = ?', [
        paymentId,
      ]);
      await payDb.executeMutation('DELETE FROM payments WHERE id = ?', [paymentId]);
    }
  } finally {
    await payDb.close();
  }
});
