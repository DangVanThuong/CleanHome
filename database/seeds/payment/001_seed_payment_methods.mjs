export async function runSeed(conn) {
  await conn.beginTransaction();
  try {
    const methods = [
      [
        'CASH',
        'Tiền mặt',
        'Thanh toán tiền mặt khi hoàn thành dịch vụ hoặc nhận hàng; chỉ ghi nhận PAID khi người có thẩm quyền xác nhận đã thu.',
        0,
        1,
        1,
      ],
      [
        'BANK_TRANSFER',
        'Chuyển khoản ngân hàng',
        'Chuyển khoản theo mã tham chiếu đơn hàng; chỉ ghi nhận PAID sau khi đối soát sao kê.',
        0,
        1,
        2,
      ],
      [
        'VNPAY',
        'Cổng thanh toán VNPAY',
        'Thanh toán trực tuyến qua VNPAY; chỉ ghi nhận PAID sau khi xác minh chữ ký HMAC callback/IPN phía server.',
        1,
        0,
        3,
      ],
    ];

    for (const [
      code,
      displayName,
      description,
      onlineCallback,
      manualVerify,
      sortOrder,
    ] of methods) {
      await conn.execute(
        `INSERT INTO payment_methods (
           code, display_name, description, requires_online_callback,
           requires_manual_verification, is_active, sort_order
         )
         VALUES (?, ?, ?, ?, ?, 1, ?)
         ON DUPLICATE KEY UPDATE
           display_name = VALUES(display_name),
           description = VALUES(description),
           requires_online_callback = VALUES(requires_online_callback),
           requires_manual_verification = VALUES(requires_manual_verification),
           is_active = 1,
           sort_order = VALUES(sort_order)`,
        [code, displayName, description, onlineCallback, manualVerify, sortOrder],
      );
    }

    const [methodRows] = await conn.execute('SELECT id, code FROM payment_methods');
    const methodMap = new Map(methodRows.map((row) => [row.code, row.id]));
    const payments = [
      [
        'PMT-SVO-1001',
        'payment-seed-svo-1001',
        'SERVICE_ORDER',
        1,
        null,
        'SVO-202612-1001',
        3,
        'BANK_TRANSFER',
        850000,
        'PAID',
        'CLEANHOME-SVO-1001',
      ],
      [
        'PMT-SVO-1002',
        'payment-seed-svo-1002',
        'SERVICE_ORDER',
        2,
        null,
        'SVO-202612-1002',
        3,
        'CASH',
        350000,
        'PAID',
        null,
      ],
      [
        'PMT-SVO-1003',
        'payment-seed-svo-1003',
        'SERVICE_ORDER',
        3,
        null,
        'SVO-202612-1003',
        3,
        'BANK_TRANSFER',
        240000,
        'AWAITING_VERIFICATION',
        'CLEANHOME-SVO-1003',
      ],
      [
        'PMT-PVO-2001',
        'payment-seed-pvo-2001',
        'PRODUCT_ORDER',
        null,
        1,
        'PVO-202612-2001',
        3,
        'BANK_TRANSFER',
        424000,
        'PAID',
        'CLEANHOME-PVO-2001',
      ],
      [
        'PMT-PVO-2002',
        'payment-seed-pvo-2002',
        'PRODUCT_ORDER',
        null,
        2,
        'PVO-202612-2002',
        3,
        'CASH',
        154000,
        'PAID',
        null,
      ],
      [
        'PMT-PVO-2003',
        'payment-seed-pvo-2003',
        'PRODUCT_ORDER',
        null,
        3,
        'PVO-202612-2003',
        3,
        'BANK_TRANSFER',
        150000,
        'AWAITING_VERIFICATION',
        'CLEANHOME-PVO-2003',
      ],
      [
        'PMT-PVO-2004',
        'payment-seed-pvo-2004',
        'PRODUCT_ORDER',
        null,
        4,
        'PVO-202612-2004',
        3,
        'CASH',
        349000,
        'PENDING',
        null,
      ],
    ];

    for (const [
      code,
      idempotencyKey,
      orderType,
      serviceOrderId,
      productOrderId,
      orderCode,
      customerId,
      methodCode,
      amount,
      status,
      bankReference,
    ] of payments) {
      const paid = status === 'PAID';
      await conn.execute(
        `INSERT INTO payments (
          payment_code, idempotency_key, order_type, service_order_id, product_order_id,
          order_code_snapshot, customer_id, payment_method_id, method_code, amount,
          paid_amount, payment_status, bank_transfer_reference, bank_transfer_content,
          paid_at, confirmed_by_user_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE payment_status = VALUES(payment_status), paid_amount = VALUES(paid_amount)`,
        [
          code,
          idempotencyKey,
          orderType,
          serviceOrderId,
          productOrderId,
          orderCode,
          customerId,
          methodMap.get(methodCode),
          methodCode,
          amount,
          paid ? amount : 0,
          status,
          bankReference,
          bankReference ? `Thanh toan ${orderCode}` : null,
          paid ? new Date() : null,
          paid ? 1 : null,
        ],
      );

      const [paymentRows] = await conn.execute('SELECT id FROM payments WHERE payment_code = ?', [
        code,
      ]);
      const paymentId = paymentRows[0].id;
      await conn.execute(
        `INSERT INTO payment_status_history (payment_id, from_status, to_status, actor_type, actor_user_id, reason)
         SELECT ?, NULL, ?, 'SYSTEM', 1, 'Khởi tạo trạng thái thanh toán vận hành'
         WHERE NOT EXISTS (SELECT 1 FROM payment_status_history WHERE payment_id = ? AND to_status = ?)`,
        [paymentId, status, paymentId, status],
      );
      await conn.execute(
        `INSERT INTO payment_transactions (
          payment_id, transaction_ref, idempotency_key, transaction_type, provider,
          amount, transaction_status, actor_user_id, note, processed_at
        )
        SELECT ?, ?, ?, ?, ?, ?, ?, 1, ?, ?
        WHERE NOT EXISTS (SELECT 1 FROM payment_transactions WHERE payment_id = ?)`,
        [
          paymentId,
          `${code}-TXN`,
          `${idempotencyKey}-txn`,
          paid ? (methodCode === 'CASH' ? 'CASH_COLLECTION' : 'BANK_RECONCILIATION') : 'INITIATION',
          methodCode === 'CASH'
            ? 'INTERNAL_CASH'
            : methodCode === 'BANK_TRANSFER'
              ? 'BANK_MANUAL'
              : 'VNPAY',
          amount,
          paid ? 'SUCCEEDED' : 'PENDING',
          paid ? 'Đã ghi nhận thanh toán' : 'Chờ xử lý thanh toán',
          paid ? new Date() : null,
          paymentId,
        ],
      );
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  }
}
