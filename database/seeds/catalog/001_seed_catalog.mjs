export async function runSeed(conn) {
  await conn.beginTransaction();
  try {
    const categories = [
      [
        'CAT-SVC-REGULAR',
        've-sinh-dinh-ky',
        'Vệ sinh nhà ở định kỳ',
        'Dọn dẹp nhà cửa, căn hộ và phòng ở theo giờ',
        1,
      ],
      [
        'CAT-SVC-DEEP',
        'tong-ve-sinh',
        'Tổng vệ sinh chuyên sâu',
        'Làm sạch toàn diện căn hộ, nhà phố hoặc sau xây dựng',
        2,
      ],
      [
        'CAT-SVC-CARE',
        've-sinh-noi-that-thiet-bi',
        'Vệ sinh nội thất & thiết bị',
        'Giặt sofa, nệm, rèm và bảo dưỡng máy lạnh tại nhà',
        3,
      ],
    ];

    for (const [code, slug, name, description, sortOrder] of categories) {
      await conn.execute(
        `INSERT INTO service_categories (code, slug, name, description, sort_order, status)
         VALUES (?, ?, ?, ?, ?, 'ACTIVE')
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           description = VALUES(description),
           sort_order = VALUES(sort_order)`,
        [code, slug, name, description, sortOrder],
      );
    }

    const [catRows] = await conn.execute('SELECT id, code FROM service_categories');
    const catMap = new Map(catRows.map((c) => [c.code, c.id]));

    const services = [
      {
        categoryCode: 'CAT-SVC-REGULAR',
        code: 'SVC-HOURLY-CLEAN',
        slug: 'don-nha-theo-gio',
        name: 'Dọn dẹp nhà theo giờ',
        shortDesc: 'Lau dọn phòng khách, phòng ngủ, bếp và nhà vệ sinh cơ bản.',
        unitLabel: 'giờ',
        basePrice: '120000.00',
        durationMinutes: 120,
        minQty: '2.00',
        maxQty: '8.00',
        staffCount: 1,
        sortOrder: 1,
        imageUrl: '/images/services/don-nha-theo-gio.png',
      },
      {
        categoryCode: 'CAT-SVC-DEEP',
        code: 'SVC-DEEP-CLEAN',
        slug: 'tong-ve-sinh-nha-o',
        name: 'Tổng vệ sinh căn hộ & nhà phố',
        shortDesc: 'Làm sạch sâu toàn bộ bề mặt, trần, kính, bếp và thiết bị vệ sinh.',
        unitLabel: 'gói',
        basePrice: '850000.00',
        durationMinutes: 240,
        minQty: '1.00',
        maxQty: '3.00',
        staffCount: 2,
        sortOrder: 2,
        imageUrl: '/images/services/tong-ve-sinh.png',
      },
      {
        categoryCode: 'CAT-SVC-CARE',
        code: 'SVC-SOFA-CLEAN',
        slug: 've-sinh-ghe-sofa',
        name: 'Giặt & khử khuẩn ghế Sofa tại nhà',
        shortDesc: 'Hút bụi chuyên sâu, phun hút dung dịch sinh học khử mùi và diệt khuẩn.',
        unitLabel: 'bộ',
        basePrice: '350000.00',
        durationMinutes: 90,
        minQty: '1.00',
        maxQty: '5.00',
        staffCount: 1,
        sortOrder: 3,
        imageUrl: '/images/services/ve-sinh-sofa.png',
      },
      {
        categoryCode: 'CAT-SVC-CARE',
        code: 'SVC-AC-WASH',
        slug: 've-sinh-may-lanh',
        name: 'Vệ sinh máy lạnh treo tường',
        shortDesc: 'Xịt rửa dàn lạnh, dàn nóng, lưới lọc và kiểm tra thông thoát nước.',
        unitLabel: 'máy',
        basePrice: '180000.00',
        durationMinutes: 60,
        minQty: '1.00',
        maxQty: '10.00',
        staffCount: 1,
        sortOrder: 4,
        imageUrl: '/images/services/ve-sinh-may-lanh.png',
      },
      {
        categoryCode: 'CAT-SVC-REGULAR',
        code: 'SVC-MOVE-IN-CLEAN',
        slug: 've-sinh-truoc-khi-nhan-nha',
        name: 'Vệ sinh trước khi nhận nhà',
        shortDesc: 'Làm sạch căn hộ mới bàn giao trước khi chuyển đồ vào ở.',
        unitLabel: 'gói',
        basePrice: '650000.00',
        durationMinutes: 180,
        minQty: '1.00',
        maxQty: '3.00',
        staffCount: 2,
        sortOrder: 5,
        imageUrl: '/images/services/tong-ve-sinh.png',
      },
      {
        categoryCode: 'CAT-SVC-DEEP',
        code: 'SVC-POST-RENOVATION',
        slug: 've-sinh-sau-cai-tao',
        name: 'Vệ sinh sau sửa chữa',
        shortDesc: 'Thu gom bụi mịn, vệ sinh kính, sàn và bề mặt sau thi công.',
        unitLabel: 'gói',
        basePrice: '1200000.00',
        durationMinutes: 360,
        minQty: '1.00',
        maxQty: '2.00',
        staffCount: 3,
        sortOrder: 6,
        imageUrl: '/images/services/tong-ve-sinh.png',
      },
      {
        categoryCode: 'CAT-SVC-CARE',
        code: 'SVC-MATTRESS-CLEAN',
        slug: 'giat-nem-tai-nha',
        name: 'Giặt nệm tại nhà',
        shortDesc: 'Hút bụi, phun dung dịch và sấy khô bề mặt nệm tại chỗ.',
        unitLabel: 'tấm',
        basePrice: '280000.00',
        durationMinutes: 75,
        minQty: '1.00',
        maxQty: '6.00',
        staffCount: 1,
        sortOrder: 7,
        imageUrl: '/images/services/ve-sinh-sofa.png',
      },
      {
        categoryCode: 'CAT-SVC-CARE',
        code: 'SVC-CURTAIN-CLEAN',
        slug: 've-sinh-rem-cua',
        name: 'Vệ sinh rèm cửa tại nhà',
        shortDesc: 'Làm sạch rèm vải, rèm cuốn và xử lý mùi trong không gian sống.',
        unitLabel: 'bộ',
        basePrice: '220000.00',
        durationMinutes: 90,
        minQty: '1.00',
        maxQty: '8.00',
        staffCount: 1,
        sortOrder: 8,
        imageUrl: '/images/services/ve-sinh-sofa.png',
      },
    ];

    for (const svc of services) {
      const categoryId = catMap.get(svc.categoryCode);
      await conn.execute(
        `INSERT INTO services (
           category_id, code, slug, name, short_description, description,
           unit_label, base_price, currency, base_duration_minutes,
           min_quantity, max_quantity, required_staff_count, status, sort_order
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'VND', ?, ?, ?, ?, 'ACTIVE', ?)
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           short_description = VALUES(short_description),
           base_price = VALUES(base_price),
           base_duration_minutes = VALUES(base_duration_minutes)`,
        [
          categoryId,
          svc.code,
          svc.slug,
          svc.name,
          svc.shortDesc,
          svc.shortDesc,
          svc.unitLabel,
          svc.basePrice,
          svc.durationMinutes,
          svc.minQty,
          svc.maxQty,
          svc.staffCount,
          svc.sortOrder,
        ],
      );

      const [svcRows] = await conn.execute('SELECT id FROM services WHERE code = ?', [svc.code]);
      const serviceId = svcRows[0].id;

      await conn.execute(
        `INSERT INTO service_options (
           service_id, code, name, option_type, price_delta, duration_delta_minutes, is_required, is_active, sort_order
         )
         VALUES (?, 'STANDARD', 'Gói tiêu chuẩn', 'PACKAGE_TIER', 0.00, 0, 1, 1, 1)
         ON DUPLICATE KEY UPDATE name = VALUES(name), is_active = 1`,
        [serviceId],
      );

      const [priceCount] = await conn.execute(
        'SELECT COUNT(*) AS total FROM service_prices WHERE service_id = ?',
        [serviceId],
      );
      if (Number(priceCount[0].total) === 0) {
        await conn.execute(
          `INSERT INTO service_prices (service_id, price_name, unit_price, currency, min_qty, is_active)
           VALUES (?, 'Giá niêm yết tiêu chuẩn', ?, 'VND', ?, 1)`,
          [serviceId, svc.basePrice, svc.minQty],
        );
      }

      const [imgCount] = await conn.execute(
        'SELECT COUNT(*) AS total FROM service_images WHERE service_id = ?',
        [serviceId],
      );
      if (Number(imgCount[0].total) === 0) {
        await conn.execute(
          `INSERT INTO service_images (service_id, image_url, alt_text, is_primary, sort_order)
           VALUES (?, ?, ?, 1, 1)`,
          [serviceId, svc.imageUrl, svc.name],
        );
      }
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  }
}
