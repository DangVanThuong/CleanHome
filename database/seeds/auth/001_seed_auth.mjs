import crypto from 'node:crypto';

function hashPasswordScrypt(rawSecret) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(rawSecret, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export async function runSeed(conn) {
  const seedSecret = process.env.DEV_SEED_DEFAULT_PASSWORD?.trim() || 'Cleanhome@123';

  await conn.beginTransaction();
  try {
    const roles = [
      ['CUSTOMER', 'Khách hàng', 'Khách hàng đặt dịch vụ vệ sinh và mua sản phẩm vệ sinh'],
      [
        'STAFF',
        'Nhân viên vệ sinh',
        'Nhân viên thực hiện công việc dịch vụ vệ sinh được phân công',
      ],
      ['ADMIN', 'Quản trị viên', 'Quản trị vận hành toàn hệ thống CleanHome 2.0'],
    ];

    for (const [code, name, description] of roles) {
      await conn.execute(
        `INSERT INTO roles (code, name, description, is_system)
         VALUES (?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description)`,
        [code, name, description],
      );
    }

    const permissions = [
      ['service_catalog:read', 'catalog', 'Xem danh mục dịch vụ'],
      ['service_catalog:manage', 'catalog', 'Quản lý danh mục và dịch vụ vệ sinh'],
      ['product_catalog:read', 'product', 'Xem danh mục sản phẩm'],
      ['product_catalog:manage', 'product', 'Quản lý danh mục và sản phẩm vệ sinh'],
      ['cart:manage_own', 'product', 'Quản lý giỏ hàng cá nhân'],
      ['service_order:create', 'order', 'Đặt lịch dịch vụ vệ sinh'],
      ['service_order:read_own', 'order', 'Theo dõi đơn dịch vụ cá nhân'],
      ['service_order:manage', 'order', 'Điều phối và quản lý đơn dịch vụ'],
      ['product_order:create', 'order', 'Đặt mua sản phẩm vệ sinh'],
      ['product_order:read_own', 'order', 'Theo dõi đơn mua sản phẩm cá nhân'],
      ['product_order:manage', 'order', 'Xử lý và giao nhận đơn hàng sản phẩm'],
      ['service_job:execute', 'staff', 'Nhận và cập nhật tiến độ công việc dịch vụ'],
      ['inventory:manage', 'inventory', 'Quản lý nhập/xuất/điều chỉnh tồn kho'],
      ['payment:confirm', 'payment', 'Xác nhận tiền mặt và đối soát thanh toán'],
      ['user:manage', 'user', 'Quản lý tài khoản khách hàng và nhân viên'],
    ];

    for (const [code, mod, name] of permissions) {
      await conn.execute(
        `INSERT INTO permissions (code, module, name)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE module = VALUES(module), name = VALUES(name)`,
        [code, mod, name],
      );
    }

    const [roleRows] = await conn.execute('SELECT id, code FROM roles');
    const [permRows] = await conn.execute('SELECT id, code FROM permissions');
    const roleMap = new Map(roleRows.map((r) => [r.code, r.id]));
    const permMap = new Map(permRows.map((p) => [p.code, p.id]));

    const rolePermGrants = {
      CUSTOMER: [
        'service_catalog:read',
        'product_catalog:read',
        'cart:manage_own',
        'service_order:create',
        'service_order:read_own',
        'product_order:create',
        'product_order:read_own',
      ],
      STAFF: ['service_catalog:read', 'service_job:execute'],
      ADMIN: permissions.map((p) => p[0]),
    };

    for (const [roleCode, permCodes] of Object.entries(rolePermGrants)) {
      const roleId = roleMap.get(roleCode);
      for (const permCode of permCodes) {
        const permId = permMap.get(permCode);
        await conn.execute(
          `INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)`,
          [roleId, permId],
        );
      }
    }

    const accounts = [
      {
        userId: 1,
        email: 'admin@cleanhome.local',
        phone: '0903124501',
        roleId: roleMap.get('ADMIN'),
      },
      {
        userId: 2,
        email: 'staff@cleanhome.local',
        phone: '0903124502',
        roleId: roleMap.get('STAFF'),
      },
      {
        userId: 3,
        email: 'customer@cleanhome.local',
        phone: '0903124503',
        roleId: roleMap.get('CUSTOMER'),
      },
      {
        userId: 4,
        email: 'staff2@cleanhome.local',
        phone: '0903124504',
        roleId: roleMap.get('STAFF'),
      },
      {
        userId: 5,
        email: 'staff3@cleanhome.local',
        phone: '0903124505',
        roleId: roleMap.get('STAFF'),
      },
      {
        userId: 6,
        email: 'staff4@cleanhome.local',
        phone: '0903124506',
        roleId: roleMap.get('STAFF'),
      },
      {
        userId: 7,
        email: 'customer2@cleanhome.local',
        phone: '0903124507',
        roleId: roleMap.get('CUSTOMER'),
      },
      {
        userId: 8,
        email: 'customer3@cleanhome.local',
        phone: '0903124508',
        roleId: roleMap.get('CUSTOMER'),
      },
      {
        userId: 9,
        email: 'customer4@cleanhome.local',
        phone: '0903124509',
        roleId: roleMap.get('CUSTOMER'),
      },
      {
        userId: 10,
        email: 'customer5@cleanhome.local',
        phone: '0903124510',
        roleId: roleMap.get('CUSTOMER'),
      },
      {
        userId: 11,
        email: 'customer6@cleanhome.local',
        phone: '0903124511',
        roleId: roleMap.get('CUSTOMER'),
      },
    ];

    for (const acc of accounts) {
      const passwordHash = hashPasswordScrypt(seedSecret);
      await conn.execute(
        `INSERT INTO user_credentials (
           user_id, email, phone, password_hash, password_algo, role_id, account_status,
           email_verified_at, phone_verified_at
         )
         VALUES (?, ?, ?, ?, 'scrypt', ?, 'ACTIVE', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))
         ON DUPLICATE KEY UPDATE
           role_id = VALUES(role_id),
           account_status = VALUES(account_status)`,
        [acc.userId, acc.email, acc.phone, passwordHash, acc.roleId],
      );
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  }
}
