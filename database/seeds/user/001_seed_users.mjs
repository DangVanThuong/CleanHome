export async function runSeed(conn) {
  await conn.beginTransaction();
  try {
    const users = [
      [1, 'USR-000001', 'admin@cleanhome.local', '0903124501', 'ADMIN', 'Nguyễn Minh Quân'],
      [2, 'USR-000002', 'staff@cleanhome.local', '0903124502', 'STAFF', 'Trần Ngọc Anh'],
      [3, 'USR-000003', 'customer@cleanhome.local', '0903124503', 'CUSTOMER', 'Phạm Minh Thư'],
      [4, 'USR-000004', 'staff2@cleanhome.local', '0903124504', 'STAFF', 'Lê Thanh Sơn'],
      [5, 'USR-000005', 'staff3@cleanhome.local', '0903124505', 'STAFF', 'Nguyễn Phương Linh'],
      [6, 'USR-000006', 'staff4@cleanhome.local', '0903124506', 'STAFF', 'Trần Quang Huy'],
      [7, 'USR-000007', 'customer2@cleanhome.local', '0903124507', 'CUSTOMER', 'Nguyễn Hoàng Nam'],
      [8, 'USR-000008', 'customer3@cleanhome.local', '0903124508', 'CUSTOMER', 'Lê Thu Hà'],
      [9, 'USR-000009', 'customer4@cleanhome.local', '0903124509', 'CUSTOMER', 'Vũ Minh Khôi'],
      [10, 'USR-000010', 'customer5@cleanhome.local', '0903124510', 'CUSTOMER', 'Đặng Ngọc Mai'],
      [11, 'USR-000011', 'customer6@cleanhome.local', '0903124511', 'CUSTOMER', 'Phan Gia Huy'],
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
           3, 'Nhà riêng', 'SERVICE', 'Phạm Minh Thư', '0903124503',
           'TP. Hồ Chí Minh', 'Quận 7', 'Phường Tân Phong', '120 Nguyễn Lương Bằng',
           '120 Nguyễn Lương Bằng, Phường Tân Phong, Quận 7, TP. Hồ Chí Minh',
           'APARTMENT', 72.50, 1, 0
         ),
         (
           3, 'Văn phòng', 'DELIVERY', 'Phạm Minh Thư', '0903124503',
           'TP. Hồ Chí Minh', 'Quận 1', 'Phường Bến Nghé', '45 Lê Duẩn',
           '45 Lê Duẩn, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
           'OFFICE', NULL, 0, 1
         )`,
      );
    }

    const additionalAddresses = [
      [
        7,
        'Nhà riêng',
        'BOTH',
        'Nguyễn Hoàng Nam',
        '0903124507',
        'TP. Hồ Chí Minh',
        'Quận 7',
        'Phường Tân Phong',
        '86 Nguyễn Thị Thập',
        '86 Nguyễn Thị Thập, Phường Tân Phong, Quận 7, TP. Hồ Chí Minh',
        'APARTMENT',
        78,
        1,
        1,
      ],
      [
        8,
        'Căn hộ',
        'BOTH',
        'Lê Thu Hà',
        '0903124508',
        'TP. Hồ Chí Minh',
        'Quận 3',
        'Phường Võ Thị Sáu',
        '42 Trần Quốc Thảo',
        '42 Trần Quốc Thảo, Phường Võ Thị Sáu, Quận 3, TP. Hồ Chí Minh',
        'TOWNHOUSE',
        64,
        1,
        1,
      ],
      [
        9,
        'Căn hộ',
        'BOTH',
        'Vũ Minh Khôi',
        '0903124509',
        'TP. Hồ Chí Minh',
        'Quận Bình Thạnh',
        'Phường 22',
        '18 Nguyễn Gia Trí',
        '18 Nguyễn Gia Trí, Phường 22, Quận Bình Thạnh, TP. Hồ Chí Minh',
        'APARTMENT',
        55,
        1,
        1,
      ],
      [
        10,
        'Văn phòng',
        'DELIVERY',
        'Đặng Ngọc Mai',
        '0903124510',
        'TP. Hồ Chí Minh',
        'Quận 1',
        'Phường Đa Kao',
        '9 Nguyễn Đình Chiểu',
        '9 Nguyễn Đình Chiểu, Phường Đa Kao, Quận 1, TP. Hồ Chí Minh',
        'OFFICE',
        null,
        0,
        1,
      ],
      [
        11,
        'Nhà phố',
        'BOTH',
        'Phan Gia Huy',
        '0903124511',
        'TP. Hồ Chí Minh',
        'Quận 2',
        'Phường Thảo Điền',
        '25 Xuân Thủy',
        '25 Xuân Thủy, Phường Thảo Điền, Quận 2, TP. Hồ Chí Minh',
        'VILLA',
        120,
        1,
        1,
      ],
    ];
    for (const address of additionalAddresses) {
      await conn.execute(
        `INSERT INTO user_addresses (
          user_id, label, address_usage, contact_name, contact_phone, province_name,
          district_name, ward_name, street_address, full_address, dwelling_type,
          area_sqm, is_default_service, is_default_delivery
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        address,
      );
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  }
}
