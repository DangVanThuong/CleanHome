export async function runSeed(conn) {
  await conn.beginTransaction();
  try {
    const categories = [
      [
        'PCAT-BIO-CLEANER',
        'dung-dich-tay-rua',
        'Dung dịch tẩy rửa sinh học',
        'Nước lau sàn, lau kính và tẩy rửa đa năng an toàn',
        1,
      ],
      [
        'PCAT-TOOLS',
        'dung-cu-ve-sinh',
        'Dụng cụ vệ sinh chuyên dụng',
        'Cây lau nhà, khăn microfiber và bàn chải chuyên sâu',
        2,
      ],
      [
        'PCAT-FRESHENER',
        'khu-mui-cham-soc',
        'Khử mùi & Chăm sóc không gian',
        'Xịt khử khuẩn, tinh dầu và túi hút ẩm gia đình',
        3,
      ],
    ];

    for (const [code, slug, name, description, sortOrder] of categories) {
      await conn.execute(
        `INSERT INTO product_categories (code, slug, name, description, sort_order, status)
         VALUES (?, ?, ?, ?, ?, 'ACTIVE')
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           description = VALUES(description),
           sort_order = VALUES(sort_order)`,
        [code, slug, name, description, sortOrder],
      );
    }

    const [catRows] = await conn.execute('SELECT id, code FROM product_categories');
    const catMap = new Map(catRows.map((c) => [c.code, c.id]));

    const products = [
      {
        categoryCode: 'PCAT-BIO-CLEANER',
        sku: 'CH-CHEM-FLOOR-1L',
        slug: 'nuoc-lau-san-sinh-hoc-huong-sa-chanh-1l',
        name: 'Nước lau sàn sinh học CleanHome hương Sả Chanh 1L',
        shortDesc: 'Công thức enzyme sinh học sạch bóng, kháng khuẩn và an toàn cho trẻ nhỏ.',
        brand: 'CleanHome Care',
        unitLabel: 'chai',
        price: '89000.00',
        weightGrams: 1100,
        attrVolume: '1000 ml',
        imageUrl: '/images/products/floor-cleaner-1l.png',
      },
      {
        categoryCode: 'PCAT-BIO-CLEANER',
        sku: 'CH-CHEM-GLASS-500ML',
        slug: 'binh-xit-lau-kinh-chong-bam-hoi-nuoc-500ml',
        name: 'Bình xịt lau kính chống bám hơi nước CleanHome 500ml',
        shortDesc: 'Làm trong bề mặt kính và gương, không để lại vệt mờ.',
        brand: 'CleanHome Care',
        unitLabel: 'chai',
        price: '65000.00',
        weightGrams: 560,
        attrVolume: '500 ml',
        imageUrl: '/images/products/glass-cleaner-500ml.png',
      },
      {
        categoryCode: 'PCAT-TOOLS',
        sku: 'CH-TOOL-MOP-360',
        slug: 'bo-cay-lau-nha-xoay-360-inox',
        name: 'Bộ cây lau nhà xoay 360 độ lồng Inox CleanHome Pro',
        shortDesc: 'Cán inox chống gỉ, bông lau sợi microfiber thấm hút gấp 3 lần.',
        brand: 'CleanHome Pro',
        unitLabel: 'bộ',
        price: '349000.00',
        weightGrams: 2800,
        attrVolume: 'Bộ tiêu chuẩn (1 thùng + 1 cây + 2 bông lau)',
        imageUrl: '/images/products/mop-360-pro.png',
      },
      {
        categoryCode: 'PCAT-TOOLS',
        sku: 'CH-TOOL-MICRO-SET5',
        slug: 'bo-5-khan-lau-da-nang-microfiber',
        name: 'Bộ 5 khăn lau đa năng Microfiber không xơ bụi',
        shortDesc: 'Dùng lau bếp, kính và nội thất gỗ mà không gây trầy xước.',
        brand: 'CleanHome Pro',
        unitLabel: 'set',
        price: '75000.00',
        weightGrams: 250,
        attrVolume: '5 khăn (30x30 cm)',
        imageUrl: '/images/products/microfiber-set5.png',
      },
      {
        categoryCode: 'PCAT-BIO-CLEANER',
        sku: 'CH-CHEM-MULTI-500ML',
        slug: 'dung-dich-lau-da-nang-500ml',
        name: 'Dung dịch lau đa năng CleanHome 500ml',
        shortDesc: 'Làm sạch bề mặt bếp, bàn và thiết bị gia dụng hằng ngày.',
        brand: 'CleanHome Care',
        unitLabel: 'chai',
        price: '72000.00',
        weightGrams: 560,
        attrVolume: '500 ml',
        imageUrl: '/images/products/glass-cleaner-500ml.png',
      },
      {
        categoryCode: 'PCAT-BIO-CLEANER',
        sku: 'CH-CHEM-DISINFECT-1L',
        slug: 'dung-dich-khu-khuan-be-mat-1l',
        name: 'Dung dịch khử khuẩn bề mặt CleanHome 1L',
        shortDesc: 'Dùng cho tay nắm cửa, bề mặt vệ sinh và khu vực có tần suất sử dụng cao.',
        brand: 'CleanHome Care',
        unitLabel: 'chai',
        price: '115000.00',
        weightGrams: 1100,
        attrVolume: '1000 ml',
        imageUrl: '/images/products/floor-cleaner-1l.png',
      },
      {
        categoryCode: 'PCAT-TOOLS',
        sku: 'CH-TOOL-BRUSH-SET3',
        slug: 'bo-ban-chai-ve-sinh-3-mon',
        name: 'Bộ bàn chải vệ sinh 3 món CleanHome Pro',
        shortDesc: 'Ba kích thước đầu bàn chải cho khe nhỏ, bồn rửa và khu vực nhà tắm.',
        brand: 'CleanHome Pro',
        unitLabel: 'bộ',
        price: '99000.00',
        weightGrams: 320,
        attrVolume: '3 món',
        imageUrl: '/images/products/microfiber-set5.png',
      },
      {
        categoryCode: 'PCAT-TOOLS',
        sku: 'CH-TOOL-SQUEEGEE-45',
        slug: 'gat-kinh-inox-45cm',
        name: 'Cây gạt kính inox 45cm CleanHome Pro',
        shortDesc: 'Lưỡi gạt mềm giúp làm khô kính nhanh, phù hợp cửa kính và phòng tắm.',
        brand: 'CleanHome Pro',
        unitLabel: 'cây',
        price: '129000.00',
        weightGrams: 480,
        attrVolume: 'Chiều dài 45 cm',
        imageUrl: '/images/products/mop-360-pro.png',
      },
      {
        categoryCode: 'PCAT-FRESHENER',
        sku: 'CH-FRESH-ROOM-250ML',
        slug: 'xich-khu-mui-phong-250ml',
        name: 'Xịt khử mùi phòng CleanHome 250ml',
        shortDesc: 'Hương dịu nhẹ cho phòng khách, phòng ngủ và không gian làm việc.',
        brand: 'CleanHome Care',
        unitLabel: 'chai',
        price: '79000.00',
        weightGrams: 300,
        attrVolume: '250 ml',
        imageUrl: '/images/products/glass-cleaner-500ml.png',
      },
      {
        categoryCode: 'PCAT-FRESHENER',
        sku: 'CH-FRESH-REFILL-500ML',
        slug: 'tinh-dau-khu-mui-refill-500ml',
        name: 'Dung dịch khuếch tán hương CleanHome 500ml',
        shortDesc: 'Dung dịch thay thế cho máy khuếch tán tại nhà và văn phòng.',
        brand: 'CleanHome Care',
        unitLabel: 'chai',
        price: '149000.00',
        weightGrams: 560,
        attrVolume: '500 ml',
        imageUrl: '/images/products/floor-cleaner-1l.png',
      },
      {
        categoryCode: 'PCAT-TOOLS',
        sku: 'CH-TOOL-GLOVE-L',
        slug: 'gang-tay-cao-su-dai-l',
        name: 'Găng tay cao su gia dụng size L',
        shortDesc: 'Găng tay dày vừa, có lớp nhám chống trượt khi vệ sinh.',
        brand: 'CleanHome Pro',
        unitLabel: 'đôi',
        price: '39000.00',
        weightGrams: 120,
        attrVolume: 'Size L',
        imageUrl: '/images/products/microfiber-set5.png',
      },
      {
        categoryCode: 'PCAT-BIO-CLEANER',
        sku: 'CH-CHEM-TOILET-700ML',
        slug: 'gel-tay-bon-cau-700ml',
        name: 'Gel tẩy bồn cầu CleanHome 700ml',
        shortDesc: 'Làm sạch cặn bẩn và mùi trong bồn cầu, chai có vòi định hướng.',
        brand: 'CleanHome Care',
        unitLabel: 'chai',
        price: '68000.00',
        weightGrams: 780,
        attrVolume: '700 ml',
        imageUrl: '/images/products/glass-cleaner-500ml.png',
      },
    ];

    for (const prod of products) {
      const categoryId = catMap.get(prod.categoryCode);
      await conn.execute(
        `INSERT INTO products (
           category_id, sku, slug, name, short_description, description,
           brand, unit_label, base_price, currency, has_variants, status
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'VND', 0, 'ACTIVE')
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           short_description = VALUES(short_description),
           base_price = VALUES(base_price),
           status = 'ACTIVE'`,
        [
          categoryId,
          prod.sku,
          prod.slug,
          prod.name,
          prod.shortDesc,
          prod.shortDesc,
          prod.brand,
          prod.unitLabel,
          prod.price,
        ],
      );

      const [prodRows] = await conn.execute('SELECT id FROM products WHERE sku = ?', [prod.sku]);
      const productId = prodRows[0].id;

      await conn.execute(
        `INSERT INTO product_variants (
           product_id, sku, variant_name, price, weight_grams, is_default, status, sort_order
         )
         VALUES (?, ?, 'Tiêu chuẩn', ?, ?, 1, 'ACTIVE', 1)
         ON DUPLICATE KEY UPDATE
           price = VALUES(price),
           weight_grams = VALUES(weight_grams)`,
        [productId, prod.sku, prod.price, prod.weightGrams],
      );

      const [attrCount] = await conn.execute(
        'SELECT COUNT(*) AS total FROM product_attributes WHERE product_id = ?',
        [productId],
      );
      if (Number(attrCount[0].total) === 0) {
        await conn.execute(
          `INSERT INTO product_attributes (product_id, attribute_key, attribute_label, attribute_value, sort_order)
           VALUES (?, 'specification', 'Quy cách đóng gói', ?, 1)`,
          [productId, prod.attrVolume],
        );
      }

      const [imgCount] = await conn.execute(
        'SELECT COUNT(*) AS total FROM product_images WHERE product_id = ?',
        [productId],
      );
      if (Number(imgCount[0].total) === 0) {
        await conn.execute(
          `INSERT INTO product_images (product_id, image_url, alt_text, is_primary, sort_order)
           VALUES (?, ?, ?, 1, 1)`,
          [productId, prod.imageUrl, prod.name],
        );
      }
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  }
}
