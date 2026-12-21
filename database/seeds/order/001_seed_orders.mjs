function utcDate(offsetDays, hour, minute = 0) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offsetDays);
  date.setUTCHours(hour, minute, 0, 0);
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

const SERVICE_ORDERS = [
  {
    code: 'SVO-202612-1001',
    key: 'service-seed-1001',
    start: utcDate(-20, 2),
    end: utcDate(-20, 6),
    duration: 240,
    staffCount: 2,
    total: 850000,
    status: 'COMPLETED',
    paymentStatus: 'PAID',
    method: 'BANK_TRANSFER',
    serviceId: 2,
    serviceCode: 'SVC-DEEP-CLEAN',
    serviceName: 'Tổng vệ sinh căn hộ & nhà phố',
    optionId: 2,
    optionName: 'Gói tiêu chuẩn',
    unit: 'gói',
    quantity: 1,
    address: [
      'Nguyễn Hoàng Nam',
      '0912456781',
      'TP. Hồ Chí Minh',
      'Quận 7',
      'Phường Tân Phong',
      '86 Nguyễn Thị Thập',
      'Căn hộ The Peak, 86 Nguyễn Thị Thập, Phường Tân Phong, Quận 7, TP. Hồ Chí Minh',
      'APARTMENT',
      78,
    ],
    note: 'Vệ sinh tổng thể trước khi gia đình chuyển về.',
  },
  {
    code: 'SVO-202612-1002',
    key: 'service-seed-1002',
    start: utcDate(-12, 7),
    end: utcDate(-12, 8, 30),
    duration: 90,
    staffCount: 1,
    total: 350000,
    status: 'COMPLETED',
    paymentStatus: 'PAID',
    method: 'CASH',
    serviceId: 3,
    serviceCode: 'SVC-SOFA-CLEAN',
    serviceName: 'Giặt & khử khuẩn ghế Sofa tại nhà',
    optionId: 3,
    optionName: 'Gói tiêu chuẩn',
    unit: 'bộ',
    quantity: 1,
    address: [
      'Lê Thu Hà',
      '0987654321',
      'TP. Hồ Chí Minh',
      'Quận 3',
      'Phường Võ Thị Sáu',
      '42 Trần Quốc Thảo',
      '42 Trần Quốc Thảo, Phường Võ Thị Sáu, Quận 3, TP. Hồ Chí Minh',
      'TOWNHOUSE',
      64,
    ],
    note: 'Có thú cưng trong nhà, vui lòng dùng dung dịch ít mùi.',
  },
  {
    code: 'SVO-202612-1003',
    key: 'service-seed-1003',
    start: utcDate(2, 2),
    end: utcDate(2, 4),
    duration: 120,
    staffCount: 1,
    total: 240000,
    status: 'CONFIRMED',
    paymentStatus: 'PENDING',
    method: 'BANK_TRANSFER',
    serviceId: 1,
    serviceCode: 'SVC-HOURLY-CLEAN',
    serviceName: 'Dọn dẹp nhà theo giờ',
    optionId: 1,
    optionName: 'Gói tiêu chuẩn',
    unit: 'giờ',
    quantity: 2,
    address: [
      'Vũ Minh Khôi',
      '0938123456',
      'TP. Hồ Chí Minh',
      'Quận Bình Thạnh',
      'Phường 22',
      '18 Nguyễn Gia Trí',
      '18 Nguyễn Gia Trí, Phường 22, Quận Bình Thạnh, TP. Hồ Chí Minh',
      'APARTMENT',
      55,
    ],
    note: 'Tập trung khu vực bếp và phòng khách.',
  },
  {
    code: 'SVO-202612-1004',
    key: 'service-seed-1004',
    start: utcDate(4, 1),
    end: utcDate(4, 2),
    duration: 60,
    staffCount: 1,
    total: 180000,
    status: 'ASSIGNED',
    paymentStatus: 'UNPAID',
    method: 'CASH',
    serviceId: 4,
    serviceCode: 'SVC-AC-WASH',
    serviceName: 'Vệ sinh máy lạnh treo tường',
    optionId: 4,
    optionName: 'Gói tiêu chuẩn',
    unit: 'máy',
    quantity: 1,
    address: [
      'Đặng Ngọc Mai',
      '0908123678',
      'TP. Hồ Chí Minh',
      'Quận 1',
      'Phường Đa Kao',
      '9 Nguyễn Đình Chiểu',
      '9 Nguyễn Đình Chiểu, Phường Đa Kao, Quận 1, TP. Hồ Chí Minh',
      'OFFICE',
      null,
    ],
    note: 'Liên hệ lễ tân trước khi đến.',
  },
  {
    code: 'SVO-202612-1005',
    key: 'service-seed-1005',
    start: utcDate(6, 3),
    end: utcDate(6, 7),
    duration: 240,
    staffCount: 2,
    total: 850000,
    status: 'PENDING_CONFIRMATION',
    paymentStatus: 'PENDING',
    method: 'VNPAY',
    serviceId: 2,
    serviceCode: 'SVC-DEEP-CLEAN',
    serviceName: 'Tổng vệ sinh căn hộ & nhà phố',
    optionId: 2,
    optionName: 'Gói tiêu chuẩn',
    unit: 'gói',
    quantity: 1,
    address: [
      'Phan Gia Huy',
      '0977123456',
      'TP. Hồ Chí Minh',
      'Quận 2',
      'Phường Thảo Điền',
      '25 Xuân Thủy',
      '25 Xuân Thủy, Phường Thảo Điền, Quận 2, TP. Hồ Chí Minh',
      'VILLA',
      120,
    ],
    note: 'Khách hàng muốn xác nhận lại khung giờ trước khi phân công.',
  },
];

const PRODUCT_ORDERS = [
  {
    code: 'PVO-202612-2001',
    key: 'product-seed-2001',
    subtotal: 424000,
    status: 'COMPLETED',
    paymentStatus: 'PAID',
    method: 'BANK_TRANSFER',
    items: [
      [
        3,
        3,
        'CH-TOOL-MOP-360',
        'Bộ cây lau nhà xoay 360 độ lồng Inox CleanHome Pro',
        'Tiêu chuẩn',
        'bộ',
        1,
        349000,
      ],
      [
        4,
        4,
        'CH-TOOL-MICRO-SET5',
        'Bộ 5 khăn lau đa năng Microfiber không xơ bụi',
        'Tiêu chuẩn',
        'set',
        1,
        75000,
      ],
    ],
    address: [
      'Nguyễn Hoàng Nam',
      '0912456781',
      'TP. Hồ Chí Minh',
      'Quận 7',
      'Phường Tân Phong',
      '86 Nguyễn Thị Thập',
      '86 Nguyễn Thị Thập, Phường Tân Phong, Quận 7, TP. Hồ Chí Minh',
    ],
  },
  {
    code: 'PVO-202612-2002',
    key: 'product-seed-2002',
    subtotal: 154000,
    status: 'DELIVERED',
    paymentStatus: 'PAID',
    method: 'CASH',
    items: [
      [
        1,
        1,
        'CH-CHEM-FLOOR-1L',
        'Nước lau sàn sinh học CleanHome hương Sả Chanh 1L',
        'Tiêu chuẩn',
        'chai',
        1,
        89000,
      ],
      [
        2,
        2,
        'CH-CHEM-GLASS-500ML',
        'Bình xịt lau kính chống bám hơi nước CleanHome 500ml',
        'Tiêu chuẩn',
        'chai',
        1,
        65000,
      ],
    ],
    address: [
      'Lê Thu Hà',
      '0987654321',
      'TP. Hồ Chí Minh',
      'Quận 3',
      'Phường Võ Thị Sáu',
      '42 Trần Quốc Thảo',
      '42 Trần Quốc Thảo, Phường Võ Thị Sáu, Quận 3, TP. Hồ Chí Minh',
    ],
  },
  {
    code: 'PVO-202612-2003',
    key: 'product-seed-2003',
    subtotal: 150000,
    status: 'PACKING',
    paymentStatus: 'PENDING',
    method: 'BANK_TRANSFER',
    items: [
      [
        4,
        4,
        'CH-TOOL-MICRO-SET5',
        'Bộ 5 khăn lau đa năng Microfiber không xơ bụi',
        'Tiêu chuẩn',
        'set',
        2,
        75000,
      ],
    ],
    address: [
      'Vũ Minh Khôi',
      '0938123456',
      'TP. Hồ Chí Minh',
      'Quận Bình Thạnh',
      'Phường 22',
      '18 Nguyễn Gia Trí',
      '18 Nguyễn Gia Trí, Phường 22, Quận Bình Thạnh, TP. Hồ Chí Minh',
    ],
  },
  {
    code: 'PVO-202612-2004',
    key: 'product-seed-2004',
    subtotal: 349000,
    status: 'PENDING_CONFIRMATION',
    paymentStatus: 'UNPAID',
    method: 'CASH',
    items: [
      [
        3,
        3,
        'CH-TOOL-MOP-360',
        'Bộ cây lau nhà xoay 360 độ lồng Inox CleanHome Pro',
        'Tiêu chuẩn',
        'bộ',
        1,
        349000,
      ],
    ],
    address: [
      'Phan Gia Huy',
      '0977123456',
      'TP. Hồ Chí Minh',
      'Quận 2',
      'Phường Thảo Điền',
      '25 Xuân Thủy',
      '25 Xuân Thủy, Phường Thảo Điền, Quận 2, TP. Hồ Chí Minh',
    ],
  },
];

const CUSTOMER_ADDRESSES = [
  [
    7,
    'Nguyễn Hoàng Nam',
    '0903124507',
    'TP. Hồ Chí Minh',
    'Quận 7',
    'Phường Tân Phong',
    '86 Nguyễn Thị Thập',
    '86 Nguyễn Thị Thập, Phường Tân Phong, Quận 7, TP. Hồ Chí Minh',
    'APARTMENT',
    78,
  ],
  [
    8,
    'Lê Thu Hà',
    '0903124508',
    'TP. Hồ Chí Minh',
    'Quận 3',
    'Phường Võ Thị Sáu',
    '42 Trần Quốc Thảo',
    '42 Trần Quốc Thảo, Phường Võ Thị Sáu, Quận 3, TP. Hồ Chí Minh',
    'TOWNHOUSE',
    64,
  ],
  [
    9,
    'Vũ Minh Khôi',
    '0903124509',
    'TP. Hồ Chí Minh',
    'Quận Bình Thạnh',
    'Phường 22',
    '18 Nguyễn Gia Trí',
    '18 Nguyễn Gia Trí, Phường 22, Quận Bình Thạnh, TP. Hồ Chí Minh',
    'APARTMENT',
    55,
  ],
  [
    10,
    'Đặng Ngọc Mai',
    '0903124510',
    'TP. Hồ Chí Minh',
    'Quận 1',
    'Phường Đa Kao',
    '9 Nguyễn Đình Chiểu',
    '9 Nguyễn Đình Chiểu, Phường Đa Kao, Quận 1, TP. Hồ Chí Minh',
    'OFFICE',
    null,
  ],
  [
    11,
    'Phan Gia Huy',
    '0903124511',
    'TP. Hồ Chí Minh',
    'Quận 2',
    'Phường Thảo Điền',
    '25 Xuân Thủy',
    '25 Xuân Thủy, Phường Thảo Điền, Quận 2, TP. Hồ Chí Minh',
    'VILLA',
    120,
  ],
];

const SERVICE_TEMPLATES = [
  ['SVC-HOURLY-CLEAN', 'Dọn dẹp nhà theo giờ', 'giờ', 120, 2, 240000, 1, 1],
  ['SVC-DEEP-CLEAN', 'Tổng vệ sinh căn hộ & nhà phố', 'gói', 240, 1, 850000, 2, 2],
  ['SVC-SOFA-CLEAN', 'Giặt & khử khuẩn ghế Sofa tại nhà', 'bộ', 90, 1, 350000, 1, 3],
  ['SVC-AC-WASH', 'Vệ sinh máy lạnh treo tường', 'máy', 60, 1, 180000, 1, 4],
];

const GENERATED_SERVICE_ORDERS = Array.from({ length: 12 }, (_, index) => {
  const [serviceCode, serviceName, unit, duration, quantity, total, staffCount, serviceId] =
    SERVICE_TEMPLATES[index % SERVICE_TEMPLATES.length];
  const address = CUSTOMER_ADDRESSES[index % CUSTOMER_ADDRESSES.length];
  const isCompleted = index < 5;
  const isConfirmed = index >= 5 && index < 9;
  const startOffset = isCompleted ? -(30 - index * 3) : 8 + index;
  const start = utcDate(startOffset, 1 + (index % 5));
  const end = utcDate(startOffset, 1 + (index % 5) + Math.ceil(duration / 60));
  const status = isCompleted ? 'COMPLETED' : isConfirmed ? 'CONFIRMED' : 'PENDING_CONFIRMATION';
  return {
    code: `SVO-202612-${1010 + index}`,
    key: `service-seed-${1010 + index}`,
    customerId: address[0],
    start,
    end,
    duration,
    staffCount,
    total,
    status,
    paymentStatus: isCompleted ? 'PAID' : isConfirmed ? 'PENDING' : 'UNPAID',
    method: ['CASH', 'BANK_TRANSFER', 'VNPAY'][index % 3],
    serviceId,
    serviceCode,
    serviceName,
    optionId: serviceId,
    optionName: 'Gói tiêu chuẩn',
    unit,
    quantity,
    address: address.slice(1),
    note:
      index % 2 === 0
        ? 'Khách hàng đề nghị liên hệ trước khi đến.'
        : 'Ưu tiên xử lý khu vực bếp và phòng khách.',
  };
});

const PRODUCT_TEMPLATES = [
  [1, 1, 'CH-CHEM-FLOOR-1L', 'Nước lau sàn sinh học CleanHome hương Sả Chanh 1L', 'chai', 89000],
  [
    2,
    2,
    'CH-CHEM-GLASS-500ML',
    'Bình xịt lau kính chống bám hơi nước CleanHome 500ml',
    'chai',
    65000,
  ],
  [3, 3, 'CH-TOOL-MOP-360', 'Bộ cây lau nhà xoay 360 độ lồng Inox CleanHome Pro', 'bộ', 349000],
  [5, 5, 'CH-CHEM-MULTI-500ML', 'Dung dịch lau đa năng CleanHome 500ml', 'chai', 72000],
  [9, 9, 'CH-FRESH-ROOM-250ML', 'Xịt khử mùi phòng CleanHome 250ml', 'chai', 79000],
  [11, 11, 'CH-TOOL-GLOVE-L', 'Găng tay cao su gia dụng size L', 'đôi', 39000],
];

const GENERATED_PRODUCT_ORDERS = Array.from({ length: 12 }, (_, index) => {
  const [productId, variantId, sku, name, unit, price] =
    PRODUCT_TEMPLATES[index % PRODUCT_TEMPLATES.length];
  const customer = CUSTOMER_ADDRESSES[index % CUSTOMER_ADDRESSES.length];
  const quantity = (index % 3) + 1;
  const isDelivered = index < 4;
  const isPacking = index >= 4 && index < 8;
  const status = isDelivered ? 'DELIVERED' : isPacking ? 'PACKING' : 'PENDING_CONFIRMATION';
  return {
    code: `PVO-202612-${2010 + index}`,
    key: `product-seed-${2010 + index}`,
    customerId: customer[0],
    subtotal: price * quantity,
    status,
    paymentStatus: isDelivered ? 'PAID' : isPacking ? 'PENDING' : 'UNPAID',
    method: ['CASH', 'BANK_TRANSFER', 'VNPAY'][index % 3],
    items: [[productId, variantId, sku, name, 'Tiêu chuẩn', unit, quantity, price]],
    address: customer.slice(1, 8),
  };
});

export async function runSeed(conn) {
  await conn.beginTransaction();
  try {
    for (const order of [...SERVICE_ORDERS, ...GENERATED_SERVICE_ORDERS]) {
      await conn.execute(
        `INSERT INTO service_orders (
          order_code, idempotency_key, customer_id, scheduled_start_at, scheduled_end_at,
          estimated_duration_minutes, required_staff_count, subtotal_amount, total_amount,
          order_status, payment_status, payment_method, customer_note, completed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE order_status = VALUES(order_status), payment_status = VALUES(payment_status)`,
        [
          order.code,
          order.key,
          order.customerId ?? 3,
          order.start,
          order.end,
          order.duration,
          order.staffCount,
          order.total,
          order.total,
          order.status,
          order.paymentStatus,
          order.method,
          order.note,
          order.status === 'COMPLETED' ? order.end : null,
        ],
      );

      const [orderRows] = await conn.execute('SELECT id FROM service_orders WHERE order_code = ?', [
        order.code,
      ]);
      const orderId = orderRows[0].id;
      await conn.execute(
        `INSERT INTO service_order_items (
          service_order_id, service_id, service_option_id, service_code_snapshot,
          service_name_snapshot, option_name_snapshot, unit_label_snapshot, quantity,
          unit_price, line_total, duration_minutes_snapshot
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE line_total = VALUES(line_total)`,
        [
          orderId,
          order.serviceId,
          order.optionId,
          order.serviceCode,
          order.serviceName,
          order.optionName,
          order.unit,
          order.quantity,
          order.total / order.quantity,
          order.total,
          order.duration,
        ],
      );
      await conn.execute(
        `INSERT INTO service_order_addresses (
          service_order_id, contact_name, contact_phone, province_name, district_name,
          ward_name, street_address, full_address, dwelling_type, area_sqm
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE full_address = VALUES(full_address)`,
        [orderId, ...order.address],
      );
      await conn.execute(
        `INSERT INTO service_order_status_history (service_order_id, from_status, to_status, actor_type, actor_user_id, reason)
         SELECT ?, NULL, ?, 'SYSTEM', 1, 'Khởi tạo lịch sử vận hành'
         WHERE NOT EXISTS (SELECT 1 FROM service_order_status_history WHERE service_order_id = ? AND to_status = ?)`,
        [orderId, order.status, orderId, order.status],
      );
      if (order.status === 'ASSIGNED' || order.status === 'COMPLETED') {
        await conn.execute(
          `INSERT INTO service_order_assignments (service_order_id, staff_id, assigned_by_user_id, assignment_status, accepted_at, started_at, completed_at)
           VALUES (?, 1, 1, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE assignment_status = VALUES(assignment_status)`,
          [
            orderId,
            order.status === 'COMPLETED' ? 'COMPLETED' : 'ASSIGNED',
            order.status === 'COMPLETED' ? order.start : null,
            order.status === 'COMPLETED' ? order.start : null,
            order.status === 'COMPLETED' ? order.end : null,
          ],
        );
      }
    }

    for (const order of [...PRODUCT_ORDERS, ...GENERATED_PRODUCT_ORDERS]) {
      await conn.execute(
        `INSERT INTO product_orders (
          order_code, idempotency_key, customer_id, subtotal_amount, shipping_fee,
          discount_amount, total_amount, order_status, payment_status, payment_method
        ) VALUES (?, ?, ?, ?, 0, 0, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE order_status = VALUES(order_status), payment_status = VALUES(payment_status)`,
        [
          order.code,
          order.key,
          order.customerId ?? 3,
          order.subtotal,
          order.subtotal,
          order.status,
          order.paymentStatus,
          order.method,
        ],
      );
      const [orderRows] = await conn.execute('SELECT id FROM product_orders WHERE order_code = ?', [
        order.code,
      ]);
      const orderId = orderRows[0].id;
      for (const item of order.items) {
        await conn.execute(
          `INSERT INTO product_order_items (
            product_order_id, product_id, variant_id, sku_snapshot, product_name_snapshot,
            variant_name_snapshot, unit_label_snapshot, quantity, unit_price, line_total
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE quantity = VALUES(quantity), line_total = VALUES(line_total)`,
          [orderId, ...item.slice(0, 7), item[7], item[6] * item[7]],
        );
      }
      await conn.execute(
        `INSERT INTO product_order_addresses (
          product_order_id, recipient_name, recipient_phone, province_name, district_name,
          ward_name, street_address, full_address
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE full_address = VALUES(full_address)`,
        [orderId, ...order.address],
      );
      await conn.execute(
        `INSERT INTO product_order_status_history (product_order_id, from_status, to_status, actor_type, actor_user_id, reason)
         SELECT ?, NULL, ?, 'SYSTEM', 1, 'Khởi tạo lịch sử vận hành'
         WHERE NOT EXISTS (SELECT 1 FROM product_order_status_history WHERE product_order_id = ? AND to_status = ?)`,
        [orderId, order.status, orderId, order.status],
      );
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  }
}
