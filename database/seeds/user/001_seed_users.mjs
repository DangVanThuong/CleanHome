export async function runSeed(conn) {
  await conn.beginTransaction();
  try {
    const users = [
      [1, 'USR-000001', 'admin.seed@cleanhome.local', '0900000001', 'ADMIN', 'Nguyễn Quản Trị'],
      [2, 'USR-000002', 'staff.seed@cleanhome.local', '0900000002', 'STAFF', 'Trần Nhân Viên'],
      [3, 'USR-000003', 'customer.seed@cleanhome.local', '0900000003', 'CUSTOMER', 'Lê Khách Hàng'],
    ];

    for (const [id, code, email, phone, roleCode, fullName] of users) {
      await conn.execute(
        `INSERT INTO users (id, user_code, email, phone, role_code, status)
         VALUES (?, ?, ?, ?, ?, 'ACTIVE')
         ON DUPLICATE KEY UPDATE
           role_code = VALUES(role_code),
           status = VALUES(status)`,
        [id, code, email, phone, roleCode],
      );

      await conn.execute(
        `INSERT INTO user_profiles (user_id, full_name, preferred_language)
         VALUES (?, ?, 'vi')
         ON DUPLICATE KEY UPDATE full_name = VALUES(full_name)`,
        [id, fullName],
      );
    }

    const [existingAddr] = await conn.execute(
      'SELECT COUNT(*) AS total FROM user_addresses WHERE user_id = ?',
      [3],
    );
    if (Number(existingAddr[0].total) === 0) {
      await conn.execute(
        `INSERT INTO user_addresses (
           user_id, label, address_usage, contact_name, contact_phone,
           province_name, district_name, ward_name, street_address, full_address,
           dwelling_type, area_sqm, is_default_service, is_default_delivery
         )
         VALUES
         (
           3, 'Căn hộ gia đình', 'SERVICE', 'Lê Khách Hàng', '0900000003',
           'TP. Hồ Chí Minh', 'Quận 7', 'Phường Tân Phong', '120 Nguyễn Lương Bằng',
           '120 Nguyễn Lương Bằng, Phường Tân Phong, Quận 7, TP. Hồ Chí Minh',
           'APARTMENT', 72.50, 1, 0
         ),
         (
           3, 'Địa chỉ nhận hàng', 'DELIVERY', 'Lê Khách Hàng', '0900000003',
           'TP. Hồ Chí Minh', 'Quận 1', 'Phường Bến Nghé', '45 Lê Duẩn',
           '45 Lê Duẩn, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
           'OFFICE', NULL, 0, 1
         )`,
      );
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  }
}
