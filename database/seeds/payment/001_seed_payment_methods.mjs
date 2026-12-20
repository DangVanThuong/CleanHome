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

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  }
}
