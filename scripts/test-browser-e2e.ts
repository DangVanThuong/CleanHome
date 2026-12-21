import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import type { RowDataPacket } from 'mysql2/promise';
import { chromium, type Page } from 'playwright-core';
import { loadMonorepoEnv } from '../packages/shared/src/index.js';
import {
  createAuthDatabase,
  hashPasswordBcrypt,
  readAuthServiceConfig,
} from '../backend/services/auth-service/src/index.js';

loadMonorepoEnv();

const CUSTOMER_URL = process.env.NEXT_PUBLIC_CUSTOMER_APP_URL || 'http://localhost:3001';
const STAFF_URL = process.env.NEXT_PUBLIC_STAFF_APP_URL || 'http://localhost:3002';
const ADMIN_URL = process.env.NEXT_PUBLIC_ADMIN_APP_URL || 'http://localhost:3003';
const GATEWAY_URL = process.env.NEXT_PUBLIC_API_GATEWAY_URL || 'http://localhost:4000/api/v1';

const FIXTURE_PASS = 'E2eTestPass!2026';
const ADMIN_EMAIL = 'e2e.admin@cleanhome.local';
const STAFF_EMAIL = 'e2e.staff@cleanhome.local';

function resolveLocalBrowserExecutable(): string {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No local Chrome or Edge executable found for Playwright E2E.');
}

async function api<T>(
  path: string,
  opts: { method?: string; token?: string; body?: unknown } = {},
): Promise<{ status: number; data: T }> {
  const res = await fetch(`${GATEWAY_URL}${path}`, {
    method: opts.method ?? 'GET',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    },
    ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
  });
  const json = await res.json();
  return { status: res.status, data: json as T };
}

async function assertNoHorizontalOverflow(page: Page, label: string): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert.ok(
    metrics.scrollWidth <= metrics.clientWidth + 4,
    `Horizontal overflow on ${label}: scrollWidth=${metrics.scrollWidth}, clientWidth=${metrics.clientWidth}`,
  );
}

async function ensureAdminAndStaffFixtures(): Promise<{ staffCode: string }> {
  const authDb = createAuthDatabase();
  const authCfg = readAuthServiceConfig();
  try {
    const roles = await authDb.queryRows<RowDataPacket[]>('SELECT id, code FROM roles');
    const roleMap = new Map(roles.map((r) => [String(r.code), Number(r.id)]));
    const hash = await hashPasswordBcrypt(FIXTURE_PASS, authCfg.bcryptSaltRounds);

    for (const [email, roleCode] of [
      [ADMIN_EMAIL, 'ADMIN'],
      [STAFF_EMAIL, 'STAFF'],
    ] as const) {
      await authDb.executeMutation(
        `INSERT INTO user_credentials (email, password_hash, password_algo, role_id, account_status)
         VALUES (?, ?, 'bcrypt', ?, 'ACTIVE')
         ON DUPLICATE KEY UPDATE
           password_hash = VALUES(password_hash),
           password_algo = 'bcrypt',
           role_id = VALUES(role_id),
           account_status = 'ACTIVE'`,
        [email, hash, roleMap.get(roleCode)!],
      );
    }
  } finally {
    await authDb.close();
  }

  const adminLogin = await api<{ data: { accessToken: string } }>('/auth/login', {
    method: 'POST',
    body: { email: ADMIN_EMAIL, password: FIXTURE_PASS },
  });
  const staffLogin = await api<{ data: { accessToken: string; user: { id: number } } }>(
    '/auth/login',
    {
      method: 'POST',
      body: { email: STAFF_EMAIL, password: FIXTURE_PASS },
    },
  );
  assert.equal(adminLogin.status, 200);
  assert.equal(staffLogin.status, 200);

  const adminToken = adminLogin.data.data.accessToken;
  const staffToken = staffLogin.data.data.accessToken;
  const staffUserId = staffLogin.data.data.user.id;

  let staffProfileId = 0;
  let staffCode = 'STF-E2E-01';
  const meStaff = await api<{ data?: { id: number; staffCode: string } }>('/staff/me', {
    token: staffToken,
  });
  if (meStaff.status === 200 && meStaff.data.data) {
    staffProfileId = meStaff.data.data.id;
    staffCode = meStaff.data.data.staffCode;
  } else {
    const created = await api<{ data: { id: number; staffCode: string } }>('/staff', {
      method: 'POST',
      token: adminToken,
      body: {
        userId: staffUserId,
        staffCode,
        fullName: 'Nhân Viên Kiểm Thử E2E',
        phone: '0918889900',
        email: STAFF_EMAIL,
        serviceZone: 'Quận 1, TP.HCM',
        bio: 'Tài khoản kiểm thử E2E Staff',
        experienceYears: 3,
      },
    });
    assert.equal(created.status, 201);
    staffProfileId = created.data.data.id;
  }

  const svcList = await api<{ data: Array<{ code: string; name: string }> }>(
    '/catalog/services?limit=20',
  );
  const existingSkills = await api<{ data: Array<{ id: number; serviceCode: string | null }> }>(
    '/staff/skills',
    { token: adminToken },
  );
  const skillBySvc = new Map<string, number>();
  for (const sk of existingSkills.data.data ?? []) {
    if (sk.serviceCode) skillBySvc.set(sk.serviceCode, sk.id);
  }

  const skillAssignments: Array<{ skillId: number; proficiencyLevel: 'EXPERT' }> = [];
  for (const svc of svcList.data.data ?? []) {
    let skId = skillBySvc.get(svc.code);
    if (!skId) {
      const cr = await api<{ data: { id: number } }>('/staff/skills', {
        method: 'POST',
        token: adminToken,
        body: {
          code: `SK-${svc.code}`.slice(0, 32),
          name: `Kỹ năng ${svc.name}`.slice(0, 100),
          serviceCode: svc.code,
        },
      });
      if (cr.status === 201) skId = cr.data.data.id;
    }
    if (skId) skillAssignments.push({ skillId: skId, proficiencyLevel: 'EXPERT' });
  }

  if (skillAssignments.length > 0) {
    await api(`/staff/${staffProfileId}/skills`, {
      method: 'PUT',
      token: adminToken,
      body: { skills: skillAssignments },
    });
  }

  const slots = [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
    dayOfWeek,
    startTime: '07:00',
    endTime: '21:00',
  }));
  await api('/staff/me/schedule', {
    method: 'PUT',
    token: staffToken,
    body: { slots },
  });

  return { staffCode };
}

test('CleanHome 2.0 Full-Stack Real-Browser E2E Closure (Customer + Admin + Staff)', async (t) => {
  const { staffCode } = await ensureAdminAndStaffFixtures();
  const executablePath = resolveLocalBrowserExecutable();
  const browser = await chromium.launch({ executablePath, headless: true });

  const runSuffix = `${Date.now().toString(36)}-${Math.floor(1000 + Math.random() * 8999)}`;
  const customerEmail = `e2e.cust.${runSuffix}@cleanhome.local`;
  const customerPass = 'CustE2ePass123';
  const customerPhone = `09${Math.floor(10000000 + Math.random() * 89999999)}`;

  let serviceOrderCode = '';
  let bankProductOrderCode = '';
  let cashProductOrderCode = '';

  try {
    await t.test(
      '1. Customer Desktop Regression (1280x800): Register, Login, Session Reload, Profile, Addresses, Service Booking & Product Orders (BANK_TRANSFER + CASH)',
      async () => {
        const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        const page = await context.newPage();
        const pageErrors: string[] = [];
        page.on('pageerror', (err) => pageErrors.push(err.message));

        // Register
        await page.goto(`${CUSTOMER_URL}/register`, { waitUntil: 'networkidle' });
        const regForm = page.locator('main form');
        const regInputs = regForm.locator('input');
        await regInputs.nth(0).fill(customerEmail);
        await regInputs.nth(1).fill(customerPass);
        await regInputs.nth(2).fill(customerPass);
        const regRespPromise = page.waitForResponse(
          (res) => res.url().includes('/auth/register') && res.request().method() === 'POST',
        );
        await regForm.locator('button[type="submit"]').click();
        const regResp = await regRespPromise;
        assert.equal(
          regResp.status(),
          201,
          `Register failed (${regResp.status()}): ${await regResp.text()}`,
        );
        await page.waitForURL('**/login', { timeout: 12_000 });

        // Login
        const loginForm = page.locator('main form');
        const loginInputs = loginForm.locator('input');
        await loginInputs.nth(0).fill(customerEmail);
        await loginInputs.nth(1).fill(customerPass);
        await loginForm.locator('button[type="submit"]').click();
        await page.waitForFunction(() => window.location.pathname !== '/login', undefined, {
          timeout: 10_000,
        });

        // Update Profile + verify session persists across page reload
        await page.goto(`${CUSTOMER_URL}/profile`, { waitUntil: 'networkidle' });
        await page.reload({ waitUntil: 'networkidle' });
        const profileForm = page.locator('main form');
        const profileInputs = profileForm.locator('input');
        await profileInputs.nth(0).fill('Nguyễn Khách Hàng E2E');
        await profileInputs.nth(1).fill(customerPhone);
        await profileForm.locator('button[type="submit"]').click();
        await page.locator('[role="status"]').waitFor({ timeout: 8_000 });

        // Add Default Address
        await page.goto(`${CUSTOMER_URL}/addresses`, { waitUntil: 'networkidle' });
        await page
          .getByRole('button', { name: /Thêm địa chỉ/i })
          .first()
          .click();
        const modalForm = page.locator('form').last();
        const addrInputs = modalForm.locator('input:not([type="checkbox"])');
        await addrInputs.nth(0).fill('Nguyễn Khách Hàng E2E');
        await addrInputs.nth(1).fill(customerPhone);
        await addrInputs.nth(2).fill('TP. Hồ Chí Minh');
        await addrInputs.nth(3).fill('Quận 1');
        await addrInputs.nth(4).fill('Phường Bến Nghé');
        await addrInputs.nth(5).fill('123 Lê Lợi');
        await modalForm.locator('input[type="checkbox"]').check();
        await modalForm.locator('button[type="submit"]').click();
        await page.getByText('Mặc định').waitFor({ timeout: 8_000 });

        // Service Catalog -> Service Detail -> 4-Step Booking -> SERVICE_ORDER
        await page.goto(`${CUSTOMER_URL}/services`, { waitUntil: 'networkidle' });
        await page.locator('a[href^="/services/"]').first().click();
        await page.waitForURL('**/services/*', { timeout: 8_000 });
        await page.goto(`${CUSTOMER_URL}/booking`, { waitUntil: 'networkidle' });
        await page.getByRole('button', { name: 'Tiếp tục' }).click();
        await page.getByRole('button', { name: 'Tiếp tục' }).click();
        const futureDays = 3 + Math.floor(Math.random() * 20);
        const futureDate = new Date(Date.now() + futureDays * 86_400_000)
          .toISOString()
          .slice(0, 10);
        await page.locator('input[type="date"]').fill(futureDate);
        await page.getByRole('button', { name: 'Xem xác nhận' }).click();
        await page.getByRole('button', { name: 'Xác nhận đặt dịch vụ' }).click();
        await page.waitForURL('**/orders/services**', { timeout: 10_000 });
        await page
          .getByText(/SVO-[A-Z0-9-]+/)
          .first()
          .waitFor({ timeout: 8_000 });
        const svcBodyText = await page.locator('main').innerText();
        const svcMatch = svcBodyText.match(/SVO-[A-Z0-9-]+/);
        assert.ok(svcMatch, `Expected SVO-* orderCode on /orders/services, got: ${svcBodyText}`);
        serviceOrderCode = svcMatch[0];

        // Product Catalog -> Detail -> Cart -> Checkout (BANK_TRANSFER) -> Payment Result -> Order Detail
        await page.goto(`${CUSTOMER_URL}/products`, { waitUntil: 'networkidle' });
        await page.locator('a[href^="/products/"]').first().click();
        await page.waitForURL('**/products/*', { timeout: 8_000 });
        await page.getByRole('button', { name: 'Thêm vào giỏ hàng' }).waitFor({ timeout: 8_000 });
        await page.getByRole('button', { name: 'Thêm vào giỏ hàng' }).click();
        await page.goto(`${CUSTOMER_URL}/cart`, { waitUntil: 'networkidle' });
        await page.getByRole('button', { name: 'Tăng số lượng' }).click();
        await page.getByRole('link', { name: 'Tiến hành thanh toán' }).click();
        await page.waitForURL('**/checkout', { timeout: 8_000 });
        await page.getByText('Chuyển khoản ngân hàng').waitFor({ timeout: 8_000 });
        await page.getByText('Chuyển khoản ngân hàng').click();
        await page.getByRole('button', { name: 'Xác nhận đặt hàng' }).click();
        await page.waitForURL('**/payment/result**', { timeout: 12_000 });
        await page
          .getByText(/PDO-[A-Z0-9-]+/)
          .first()
          .waitFor({ timeout: 8_000 });
        const bankResultText = await page.locator('main').innerText();
        assert.match(bankResultText, /Thông tin chuyển khoản ngân hàng/);
        const bankOrderMatch = bankResultText.match(/PDO-[A-Z0-9-]+/);
        assert.ok(bankOrderMatch, `Expected PDO-* orderCode on /payment/result`);
        bankProductOrderCode = bankOrderMatch[0];

        // Verify 'Xem đơn hàng' navigates to /orders/products/[id]
        await page.getByRole('link', { name: 'Xem đơn hàng' }).click();
        await page.waitForURL('**/orders/products/*', { timeout: 8_000 });
        await page.getByText(bankProductOrderCode).first().waitFor({ timeout: 8_000 });

        // Second Product Order with CASH
        await page.goto(`${CUSTOMER_URL}/products`, { waitUntil: 'networkidle' });
        await page.locator('a[href^="/products/"]').first().click();
        await page.waitForURL('**/products/*', { timeout: 8_000 });
        await page.getByRole('button', { name: 'Thêm vào giỏ hàng' }).waitFor({ timeout: 8_000 });
        await page.getByRole('button', { name: 'Thêm vào giỏ hàng' }).click();
        await page.goto(`${CUSTOMER_URL}/checkout`, { waitUntil: 'networkidle' });
        await page.getByText('Thanh toán tiền mặt (COD)').waitFor({ timeout: 8_000 });
        await page.getByText('Thanh toán tiền mặt (COD)').click();
        await page.getByRole('button', { name: 'Xác nhận đặt hàng' }).click();
        await page.waitForURL('**/payment/result**', { timeout: 12_000 });
        await page
          .getByText(/PDO-[A-Z0-9-]+/)
          .first()
          .waitFor({ timeout: 8_000 });
        const cashResultText = await page.locator('main').innerText();
        const cashMatch = cashResultText.match(/PDO-[A-Z0-9-]+/);
        assert.ok(cashMatch, 'Expected PDO-* orderCode for CASH order');
        cashProductOrderCode = cashMatch[0];

        // Dashboard
        await page.goto(`${CUSTOMER_URL}/dashboard`, { waitUntil: 'networkidle' });
        await page.getByText(serviceOrderCode).first().waitFor({ timeout: 8_000 });
        const dashText = await page.locator('main').innerText();
        assert.match(dashText, new RegExp(serviceOrderCode));
        assert.match(dashText, new RegExp(cashProductOrderCode));

        assert.equal(pageErrors.length, 0, `Uncaught page errors: ${pageErrors.join('; ')}`);
        await context.close();
      },
    );

    await t.test(
      '2. Admin Desktop E2E (1280x800): RBAC, Login, Session Reload, Dashboard, Service Orders, Staff Assignment, Product Orders, Payments & Logout',
      async () => {
        assert.ok(serviceOrderCode, 'serviceOrderCode must be created by Group 1');
        const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        const page = await context.newPage();
        const pageErrors: string[] = [];
        page.on('pageerror', (err) => pageErrors.push(err.message));

        // RBAC check: Customer rejected on Admin login
        await page.goto(`${ADMIN_URL}/login`, { waitUntil: 'networkidle' });
        await page.locator('#admin-email').fill(customerEmail);
        await page.locator('#admin-password').fill(customerPass);
        await page.locator('button[type="submit"]').click();
        await page.locator('.ch-alert-error').waitFor({ timeout: 8_000 });

        // Admin login
        await page.locator('#admin-email').fill(ADMIN_EMAIL);
        await page.locator('#admin-password').fill(FIXTURE_PASS);
        await page.locator('button[type="submit"]').click();
        await page.waitForURL('**/dashboard', { timeout: 10_000 });
        await page.locator('.ch-stat-grid').waitFor({ timeout: 8_000 });

        // Reload session on /dashboard
        await page.reload({ waitUntil: 'networkidle' });
        assert.match(page.url(), /\/dashboard/);
        await page.locator('.ch-stat-grid').waitFor({ timeout: 8_000 });

        // Service Orders: Confirm PENDING order, then assign Staff to serviceOrderCode
        await page.goto(`${ADMIN_URL}/orders/services`, { waitUntil: 'networkidle' });
        const svcRow = page.locator('tr', { hasText: serviceOrderCode });
        await svcRow.waitFor({ timeout: 8_000 });
        await svcRow.getByRole('button', { name: 'Xác nhận đơn' }).click();
        await page.locator('.ch-alert-success').waitFor({ timeout: 10_000 });
        await svcRow.locator('select').waitFor({ timeout: 8_000 });
        const selectEl = svcRow.locator('select');
        const optionVal = await selectEl.evaluate((sel, code) => {
          const el = sel as HTMLSelectElement;
          for (const opt of Array.from(el.options)) {
            if (opt.text.includes(code)) return opt.value;
          }
          return '';
        }, staffCode);
        assert.ok(optionVal, `Expected staff option containing ${staffCode}`);
        await selectEl.selectOption(optionVal);
        await svcRow.getByRole('button', { name: 'Phân công' }).click();
        await page.getByText(/Đã phân công nhân viên/).waitFor({ timeout: 10_000 });

        // Product Orders: Confirm CASH order & ensure NO staff assignment dropdown exists
        await page.goto(`${ADMIN_URL}/orders/products`, { waitUntil: 'networkidle' });
        assert.equal(await page.locator('table select').count(), 0);
        const cashRow = page.locator('tr', { hasText: cashProductOrderCode });
        await cashRow.waitFor({ timeout: 8_000 });
        await cashRow.getByRole('button', { name: 'Xác nhận đơn' }).click();
        await page.locator('.ch-alert-success').waitFor({ timeout: 10_000 });

        // Payments: Confirm BANK_TRANSFER payment
        await page.goto(`${ADMIN_URL}/payments`, { waitUntil: 'networkidle' });
        const bankPayRow = page.locator('tr', { hasText: bankProductOrderCode });
        await bankPayRow.waitFor({ timeout: 8_000 });
        await bankPayRow.getByRole('button', { name: 'Xác nhận thu tiền' }).click();
        await page.locator('.ch-alert-success').waitFor({ timeout: 10_000 });

        // Logout
        await page.getByRole('button', { name: 'Đăng xuất' }).click();
        await page.waitForURL('**/login', { timeout: 8_000 });

        assert.equal(pageErrors.length, 0, `Uncaught Admin page errors: ${pageErrors.join('; ')}`);
        await context.close();
      },
    );

    await t.test(
      '3. Staff Desktop E2E (1280x800): RBAC, Login, Session Reload, Dashboard, My Jobs, Job Detail, Notes, Status Update, Leave Requests & Logout',
      async () => {
        assert.ok(serviceOrderCode, 'serviceOrderCode must be created and assigned');
        const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        const page = await context.newPage();
        const pageErrors: string[] = [];
        page.on('pageerror', (err) => pageErrors.push(err.message));

        // RBAC check: Customer rejected on Staff login
        await page.goto(`${STAFF_URL}/login`, { waitUntil: 'networkidle' });
        await page.locator('#staff-email').fill(customerEmail);
        await page.locator('#staff-password').fill(customerPass);
        await page.locator('button[type="submit"]').click();
        await page.locator('.ch-alert-error').waitFor({ timeout: 8_000 });

        // Staff login
        await page.locator('#staff-email').fill(STAFF_EMAIL);
        await page.locator('#staff-password').fill(FIXTURE_PASS);
        await page.locator('button[type="submit"]').click();
        await page.waitForURL('**/dashboard', { timeout: 10_000 });
        await page.locator('.ch-stat-grid').waitFor({ timeout: 8_000 });

        // Reload session on /dashboard
        await page.reload({ waitUntil: 'networkidle' });
        assert.match(page.url(), /\/dashboard/);
        await page.locator('.ch-stat-grid').waitFor({ timeout: 8_000 });

        // Navigate to /jobs and open the assigned SERVICE_ORDER
        await page.goto(`${STAFF_URL}/jobs`, { waitUntil: 'networkidle' });
        const jobCard = page.locator('article', { hasText: serviceOrderCode });
        await jobCard.waitFor({ timeout: 8_000 });
        await jobCard.getByRole('link', { name: /Xem chi tiết/i }).click();
        await page.waitForURL('**/jobs/*', { timeout: 8_000 });

        // Add Job Note
        await page.locator('textarea').fill('Đã đến địa chỉ khách hàng và bắt đầu vệ sinh.');
        await page.getByRole('button', { name: 'Thêm ghi chú' }).click();
        await page.locator('.ch-alert-success').waitFor({ timeout: 8_000 });

        // ASSIGNED -> IN_PROGRESS -> COMPLETED
        await page.getByRole('button', { name: /IN_PROGRESS/i }).click();
        await page.getByRole('button', { name: /COMPLETED/i }).waitFor({ timeout: 8_000 });
        await page.getByRole('button', { name: /COMPLETED/i }).click();
        await page
          .locator('.ch-badge', { hasText: /Hoàn thành|COMPLETED/i })
          .waitFor({ timeout: 8_000 });

        // Leave Requests (far future 2028)
        await page.goto(`${STAFF_URL}/leave-requests`, { waitUntil: 'networkidle' });
        const leaveMonth = String(1 + Math.floor(Math.random() * 9)).padStart(2, '0');
        const leaveDay = String(10 + Math.floor(Math.random() * 15)).padStart(2, '0');
        const dateInputs = page.locator('input[type="date"]');
        await dateInputs.nth(0).fill(`2028-${leaveMonth}-${leaveDay}`);
        await dateInputs.nth(1).fill(`2028-${leaveMonth}-${Number(leaveDay) + 1}`);
        await page.locator('textarea').fill('Xin nghỉ phép kiểm thử E2E');
        await page.getByRole('button', { name: 'Gửi yêu cầu nghỉ phép' }).click();
        await page.locator('.ch-alert-success').waitFor({ timeout: 8_000 });

        // Logout
        await page.getByRole('button', { name: 'Đăng xuất' }).click();
        await page.waitForURL('**/login', { timeout: 8_000 });

        assert.equal(pageErrors.length, 0, `Uncaught Staff page errors: ${pageErrors.join('; ')}`);
        await context.close();
      },
    );

    await t.test(
      '4. Customer Mobile E2E (390x844): Login, Responsive Nav, Service Catalog, Booking, Product Catalog, Cart, Checkout, Order History & No Horizontal Overflow',
      async () => {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
        const page = await context.newPage();
        const pageErrors: string[] = [];
        page.on('pageerror', (err) => pageErrors.push(err.message));

        // Login
        await page.goto(`${CUSTOMER_URL}/login`, { waitUntil: 'networkidle' });
        await assertNoHorizontalOverflow(page, '/login (mobile)');
        const loginForm = page.locator('main form');
        const loginInputs = loginForm.locator('input');
        await loginInputs.nth(0).fill(customerEmail);
        await loginInputs.nth(1).fill(customerPass);
        await loginForm.locator('button[type="submit"]').click();
        await page.waitForFunction(() => window.location.pathname !== '/login', undefined, {
          timeout: 10_000,
        });

        // Service Catalog & Booking (mobile responsiveness + overflow)
        await page.goto(`${CUSTOMER_URL}/services`, { waitUntil: 'networkidle' });
        await assertNoHorizontalOverflow(page, '/services (mobile)');
        await page.goto(`${CUSTOMER_URL}/booking`, { waitUntil: 'networkidle' });
        await assertNoHorizontalOverflow(page, '/booking (mobile)');

        // Product Catalog -> Cart -> Checkout (mobile)
        await page.goto(`${CUSTOMER_URL}/products`, { waitUntil: 'networkidle' });
        await assertNoHorizontalOverflow(page, '/products (mobile)');
        await page.locator('a[href^="/products/"]').first().click();
        await page.waitForURL('**/products/*', { timeout: 8_000 });
        await page.getByRole('button', { name: 'Thêm vào giỏ hàng' }).waitFor({ timeout: 8_000 });
        await page.getByRole('button', { name: 'Thêm vào giỏ hàng' }).click();
        await page.goto(`${CUSTOMER_URL}/cart`, { waitUntil: 'networkidle' });
        await assertNoHorizontalOverflow(page, '/cart (mobile)');
        await page.goto(`${CUSTOMER_URL}/checkout`, { waitUntil: 'networkidle' });
        await assertNoHorizontalOverflow(page, '/checkout (mobile)');

        // Order History (verify final statuses updated by Admin & Staff)
        await page.goto(`${CUSTOMER_URL}/orders/services`, { waitUntil: 'networkidle' });
        await assertNoHorizontalOverflow(page, '/orders/services (mobile)');
        await page.getByText(serviceOrderCode).first().waitFor({ timeout: 8_000 });
        const svcText = await page.locator('main').innerText();
        assert.match(svcText, new RegExp(serviceOrderCode));
        assert.match(svcText, /COMPLETED|Hoàn thành/i);

        await page.goto(`${CUSTOMER_URL}/orders/products`, { waitUntil: 'networkidle' });
        await assertNoHorizontalOverflow(page, '/orders/products (mobile)');
        await page.getByText(bankProductOrderCode).first().waitFor({ timeout: 8_000 });
        const prodText = await page.locator('main').innerText();
        assert.match(prodText, new RegExp(bankProductOrderCode));
        assert.match(prodText, /Đã thanh toán|PAID/i);
        assert.match(prodText, new RegExp(cashProductOrderCode));
        assert.match(prodText, /Đã xác nhận|CONFIRMED/i);

        assert.equal(pageErrors.length, 0, `Uncaught mobile page errors: ${pageErrors.join('; ')}`);
        await context.close();
      },
    );
  } finally {
    await browser.close();
  }
});
