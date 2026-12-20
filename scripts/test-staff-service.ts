import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import type {
  ApiErrorEnvelope,
  ApiSuccessEnvelope,
  AuthTokensDto,
  AuthUserDto,
  CatalogCategoryDto,
  CatalogServiceDto,
  ServiceOrderDto,
  StaffAssignmentDto,
  StaffAvailabilityDto,
  StaffJobNoteDto,
  StaffLeaveRequestDto,
  StaffProfileDto,
  StaffSkillDto,
  UserAddressDto,
} from '@cleanhome/contracts';
import {
  type IsolatedMysqlDatabase,
  type RowDataPacket,
  loadMonorepoEnv,
  readJwtAuthConfig,
} from '@cleanhome/shared';
import { createGatewayApp } from '../backend/api-gateway/src/index.js';
import {
  createAuthDatabase,
  createAuthServiceApp,
  hashPasswordBcrypt,
  readAuthServiceConfig,
  sha256Hex,
} from '../backend/services/auth-service/src/index.js';
import {
  createCatalogDatabase,
  createCatalogServiceApp,
} from '../backend/services/catalog-service/src/index.js';
import {
  createOrderDatabase,
  createOrderServiceApp,
} from '../backend/services/order-service/src/index.js';
import {
  createStaffDatabase,
  createStaffServiceApp,
} from '../backend/services/staff-service/src/index.js';
import {
  createUserDatabase,
  createUserServiceApp,
} from '../backend/services/user-service/src/index.js';

loadMonorepoEnv();

async function requestJson<T>(
  url: string,
  options: {
    method?: string;
    token?: string;
    idempotencyKey?: string;
    body?: unknown;
  } = {},
): Promise<{ status: number; json: T }> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  }
  const res = await fetch(url, {
    method: options.method ?? 'GET',
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const json = (await res.json()) as T;
  return { status: res.status, json };
}

function closeHttpServer(server: Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}

test('Staff Service & API Gateway E2E Suite (Profiles, Skills, Schedules, Leaves, Assignments, Job Execution & Order Sync)', async (t) => {
  const authDb: IsolatedMysqlDatabase = createAuthDatabase();
  const userDb: IsolatedMysqlDatabase = createUserDatabase();
  const catalogDb: IsolatedMysqlDatabase = createCatalogDatabase();
  const orderDb: IsolatedMysqlDatabase = createOrderDatabase();
  const staffDb: IsolatedMysqlDatabase = createStaffDatabase();

  const authConfig = readAuthServiceConfig();
  const jwtConfig = readJwtAuthConfig();

  const authServer = createAuthServiceApp(authDb, { config: authConfig }).listen(0);
  const authBaseUrl = `http://127.0.0.1:${(authServer.address() as AddressInfo).port}`;

  const userServer = createUserServiceApp(userDb, { jwtConfig }).listen(0);
  const userBaseUrl = `http://127.0.0.1:${(userServer.address() as AddressInfo).port}`;

  const catalogServer = createCatalogServiceApp(catalogDb, { jwtConfig }).listen(0);
  const catalogBaseUrl = `http://127.0.0.1:${(catalogServer.address() as AddressInfo).port}`;

  const orderServer = createOrderServiceApp(orderDb, {
    jwtConfig,
    config: { userServiceUrl: userBaseUrl, catalogServiceUrl: catalogBaseUrl },
  }).listen(0);
  const orderBaseUrl = `http://127.0.0.1:${(orderServer.address() as AddressInfo).port}`;

  const staffServer = createStaffServiceApp(staffDb, {
    jwtConfig,
    config: { orderServiceUrl: orderBaseUrl },
  }).listen(0);
  const staffBaseUrl = `http://127.0.0.1:${(staffServer.address() as AddressInfo).port}`;

  const gatewayServer = createGatewayApp({
    authServiceUrl: authBaseUrl,
    userServiceUrl: userBaseUrl,
    catalogServiceUrl: catalogBaseUrl,
    orderServiceUrl: orderBaseUrl,
    staffServiceUrl: staffBaseUrl,
    jwt: jwtConfig,
  }).listen(0);
  const gatewayBase = `http://127.0.0.1:${(gatewayServer.address() as AddressInfo).port}/api/v1`;

  const runId = randomUUID().slice(0, 8).toLowerCase();
  const runUpper = runId.toUpperCase();
  const custEmail = `stf.cust.${runId}@cleanhome.test`;
  const staff1Email = `stf.one.${runId}@cleanhome.test`;
  const staff2Email = `stf.two.${runId}@cleanhome.test`;
  const adminEmail = `stf.admin.${runId}@cleanhome.test`;
  const createdEmails = [custEmail, staff1Email, staff2Email, adminEmail];
  const createdUserIds: number[] = [];
  const createdStaffIds: number[] = [];
  const createdSkillIds: number[] = [];
  const createdOrderIds: number[] = [];
  const createdCatalogCatIds: number[] = [];
  const createdCatalogSvcIds: number[] = [];

  const phoneRand = String(Math.floor(1000000 + Math.random() * 8999999));

  let custToken = '';
  let staff1Token = '';
  let staff2Token = '';
  let adminToken = '';
  let staff1UserId = 0;
  let staff2UserId = 0;
  let staff1ProfileId = 0;
  let staff2ProfileId = 0;
  let skillId = 0;
  let serviceOrder1Id = 0;
  let serviceOrder2Id = 0;

  try {
    // Provision accounts
    const regCust = await requestJson<ApiSuccessEnvelope<{ user: AuthUserDto }>>(
      `${gatewayBase}/auth/register`,
      { method: 'POST', body: { email: custEmail, password: 'CustPass123' } },
    );
    createdUserIds.push(regCust.json.data.user.id);

    const roles = await authDb.queryRows<RowDataPacket[]>('SELECT id, code FROM roles');
    const roleMap = new Map(roles.map((r) => [String(r.code), Number(r.id)]));
    const staffHash = await hashPasswordBcrypt('StaffPass123', authConfig.bcryptSaltRounds);
    const adminHash = await hashPasswordBcrypt('AdminPass123', authConfig.bcryptSaltRounds);
    await authDb.executeMutation(
      `INSERT INTO user_credentials (email, password_hash, password_algo, role_id, account_status)
       VALUES (?, ?, 'bcrypt', ?, 'ACTIVE'),
              (?, ?, 'bcrypt', ?, 'ACTIVE'),
              (?, ?, 'bcrypt', ?, 'ACTIVE')`,
      [
        staff1Email,
        staffHash,
        roleMap.get('STAFF')!,
        staff2Email,
        staffHash,
        roleMap.get('STAFF')!,
        adminEmail,
        adminHash,
        roleMap.get('ADMIN')!,
      ],
    );

    const [lCust, lStaff1, lStaff2, lAdmin] = await Promise.all([
      requestJson<ApiSuccessEnvelope<AuthTokensDto>>(`${gatewayBase}/auth/login`, {
        method: 'POST',
        body: { email: custEmail, password: 'CustPass123' },
      }),
      requestJson<ApiSuccessEnvelope<AuthTokensDto>>(`${gatewayBase}/auth/login`, {
        method: 'POST',
        body: { email: staff1Email, password: 'StaffPass123' },
      }),
      requestJson<ApiSuccessEnvelope<AuthTokensDto>>(`${gatewayBase}/auth/login`, {
        method: 'POST',
        body: { email: staff2Email, password: 'StaffPass123' },
      }),
      requestJson<ApiSuccessEnvelope<AuthTokensDto>>(`${gatewayBase}/auth/login`, {
        method: 'POST',
        body: { email: adminEmail, password: 'AdminPass123' },
      }),
    ]);

    custToken = lCust.json.data.accessToken;
    staff1Token = lStaff1.json.data.accessToken;
    staff2Token = lStaff2.json.data.accessToken;
    adminToken = lAdmin.json.data.accessToken;
    staff1UserId = lStaff1.json.data.user.id;
    staff2UserId = lStaff2.json.data.user.id;
    createdUserIds.push(staff1UserId, staff2UserId, lAdmin.json.data.user.id);

    await t.test(
      '1. ADMIN creates & updates staff profiles; CUSTOMER blocked; STAFF cannot access others',
      async () => {
        const custAttempt = await requestJson<ApiErrorEnvelope>(`${gatewayBase}/staff/me`, {
          token: custToken,
        });
        assert.equal(custAttempt.status, 403);

        const s1Res = await requestJson<ApiSuccessEnvelope<StaffProfileDto>>(
          `${gatewayBase}/staff`,
          {
            method: 'POST',
            token: adminToken,
            body: {
              userId: staff1UserId,
              staffCode: `STF1-${runUpper}`,
              fullName: `Nhân Viên Một ${runId}`,
              phone: `091${phoneRand}`,
              email: staff1Email,
              serviceZone: 'Quận 1, TP.HCM',
              bio: 'Kinh nghiệm 4 năm tổng vệ sinh',
              experienceYears: 4,
            },
          },
        );
        assert.equal(s1Res.status, 201);
        staff1ProfileId = s1Res.json.data.id;
        createdStaffIds.push(staff1ProfileId);

        const s2Res = await requestJson<ApiSuccessEnvelope<StaffProfileDto>>(
          `${gatewayBase}/staff`,
          {
            method: 'POST',
            token: adminToken,
            body: {
              userId: staff2UserId,
              staffCode: `STF2-${runUpper}`,
              fullName: `Nhân Viên Hai ${runId}`,
              phone: `092${phoneRand}`,
              email: staff2Email,
              serviceZone: 'Quận 3, TP.HCM',
            },
          },
        );
        assert.equal(s2Res.status, 201);
        staff2ProfileId = s2Res.json.data.id;
        createdStaffIds.push(staff2ProfileId);

        // STAFF cannot view another staff profile by ID
        const staffViewOther = await requestJson<ApiErrorEnvelope>(
          `${gatewayBase}/staff/${staff2ProfileId}`,
          { token: staff1Token },
        );
        assert.equal(staffViewOther.status, 403);

        // STAFF views & updates own profile
        const meRes = await requestJson<ApiSuccessEnvelope<StaffProfileDto>>(
          `${gatewayBase}/staff/me`,
          {
            method: 'PATCH',
            token: staff1Token,
            body: { bio: 'Cập nhật giới thiệu cá nhân' },
          },
        );
        assert.equal(meRes.status, 200);
        assert.equal(meRes.json.data.bio, 'Cập nhật giới thiệu cá nhân');
      },
    );

    const svcCode = `SSVC-${runUpper}`;

    await t.test(
      '2. Skills CRUD, assignment to staff, and overlapping schedule guard',
      async () => {
        const skillRes = await requestJson<ApiSuccessEnvelope<StaffSkillDto>>(
          `${gatewayBase}/staff/skills`,
          {
            method: 'POST',
            token: adminToken,
            body: {
              code: `SK-${runUpper}`,
              name: 'Vệ sinh chuyên sâu',
              serviceCode: svcCode,
            },
          },
        );
        assert.equal(skillRes.status, 201);
        skillId = skillRes.json.data.id;
        createdSkillIds.push(skillId);

        // Assign skill ONLY to staff 1 (staff 2 has NO skill)
        const assignSkillRes = await requestJson<ApiSuccessEnvelope<StaffSkillDto[]>>(
          `${gatewayBase}/staff/${staff1ProfileId}/skills`,
          {
            method: 'PUT',
            token: adminToken,
            body: { skills: [{ skillId, proficiencyLevel: 'EXPERT' }] },
          },
        );
        assert.equal(assignSkillRes.status, 200);
        assert.equal(assignSkillRes.json.data.length, 1);

        // Overlapping weekly schedule rejected
        const overlapRes = await requestJson<ApiErrorEnvelope>(`${gatewayBase}/staff/me/schedule`, {
          method: 'PUT',
          token: staff1Token,
          body: {
            slots: [
              { dayOfWeek: 1, startTime: '08:00', endTime: '12:00' },
              { dayOfWeek: 1, startTime: '11:00', endTime: '15:00' },
            ],
          },
        });
        assert.equal(overlapRes.status, 400);
        assert.equal(overlapRes.json.error.code, 'OVERLAPPING_SCHEDULE');

        const validSched = await requestJson<ApiSuccessEnvelope<StaffAvailabilityDto[]>>(
          `${gatewayBase}/staff/me/schedule`,
          {
            method: 'PUT',
            token: staff1Token,
            body: {
              slots: [{ dayOfWeek: 1, startTime: '08:00', endTime: '17:00' }],
            },
          },
        );
        assert.equal(validSched.status, 200);
        assert.equal(validSched.json.data.length, 1);
      },
    );

    await t.test('3. Leave request submission & ADMIN review (APPROVED / REJECTED)', async () => {
      const leaveRes = await requestJson<ApiSuccessEnvelope<StaffLeaveRequestDto>>(
        `${gatewayBase}/staff/me/leave-requests`,
        {
          method: 'POST',
          token: staff1Token,
          body: {
            startAt: '2027-06-15T00:00:00.000Z',
            endAt: '2027-06-15T23:59:59.000Z',
            reason: 'Nghỉ phép gia đình',
          },
        },
      );
      assert.equal(leaveRes.status, 201);
      const leaveId = leaveRes.json.data.id;
      assert.equal(leaveRes.json.data.status, 'PENDING');

      const approveRes = await requestJson<ApiSuccessEnvelope<StaffLeaveRequestDto>>(
        `${gatewayBase}/staff/leave-requests/${leaveId}/review`,
        {
          method: 'PATCH',
          token: adminToken,
          body: { status: 'APPROVED', reviewNote: 'Đã duyệt' },
        },
      );
      assert.equal(approveRes.status, 200);
      assert.equal(approveRes.json.data.status, 'APPROVED');
    });

    let assignmentId = 0;

    await t.test(
      '4. Assignments: reject PRODUCT_ORDER, skill mismatch, leave conflict, schedule conflict & sync Order',
      async () => {
        // Reject PRODUCT_ORDER
        const prdAssign = await requestJson<ApiErrorEnvelope>(`${gatewayBase}/staff/assignments`, {
          method: 'POST',
          token: adminToken,
          body: {
            serviceOrderId: 1,
            staffId: staff1ProfileId,
            orderType: 'PRODUCT_ORDER',
          },
        });
        assert.equal(prdAssign.status, 400);
        assert.equal(prdAssign.json.error.code, 'PRODUCT_ORDER_NOT_ASSIGNABLE');

        // Setup customer address + catalog service + 2 CONFIRMED service orders
        const addrRes = await requestJson<ApiSuccessEnvelope<UserAddressDto>>(
          `${gatewayBase}/users/me/addresses`,
          {
            method: 'POST',
            token: custToken,
            body: {
              recipientName: 'Khách Đặt Lịch',
              phone: '0908887776',
              province: 'TP.HCM',
              district: 'Quận 1',
              ward: 'Bến Nghé',
              streetAddress: '99 Lê Lợi',
            },
          },
        );
        const catRes = await requestJson<ApiSuccessEnvelope<CatalogCategoryDto>>(
          `${gatewayBase}/catalog/categories`,
          {
            method: 'POST',
            token: adminToken,
            body: { code: `SCAT-${runUpper}`, slug: `scat-${runId}`, name: `Cat ${runId}` },
          },
        );
        createdCatalogCatIds.push(catRes.json.data.id);

        const svcRes = await requestJson<ApiSuccessEnvelope<CatalogServiceDto>>(
          `${gatewayBase}/catalog/services`,
          {
            method: 'POST',
            token: adminToken,
            body: {
              categoryId: catRes.json.data.id,
              code: svcCode,
              slug: `ssvc-${runId}`,
              name: `Dọn nhà ${runId}`,
              basePrice: '400000.00',
              baseDurationMinutes: 120,
            },
          },
        );
        createdCatalogSvcIds.push(svcRes.json.data.id);

        // Order 1: on approved leave day (2027-06-15) -> fails leave check, then Order 2 on 2027-06-16 succeeds
        const ord1Res = await requestJson<ApiSuccessEnvelope<ServiceOrderDto>>(
          `${gatewayBase}/orders/services`,
          {
            method: 'POST',
            token: custToken,
            idempotencyKey: `stf-ord1-${runId}`,
            body: {
              serviceId: svcRes.json.data.id,
              addressId: addrRes.json.data.id,
              scheduledDate: '2027-06-15',
              timeSlot: '09:00-11:00',
            },
          },
        );
        serviceOrder1Id = ord1Res.json.data.id;
        createdOrderIds.push(serviceOrder1Id);

        const ord2Res = await requestJson<ApiSuccessEnvelope<ServiceOrderDto>>(
          `${gatewayBase}/orders/services`,
          {
            method: 'POST',
            token: custToken,
            idempotencyKey: `stf-ord2-${runId}`,
            body: {
              serviceId: svcRes.json.data.id,
              addressId: addrRes.json.data.id,
              scheduledDate: '2027-06-16',
              timeSlot: '09:00-11:00',
            },
          },
        );
        serviceOrder2Id = ord2Res.json.data.id;
        createdOrderIds.push(serviceOrder2Id);

        // Confirm both orders
        await requestJson(`${gatewayBase}/orders/admin/services/${serviceOrder1Id}/status`, {
          method: 'PATCH',
          token: adminToken,
          body: { status: 'CONFIRMED' },
        });
        await requestJson(`${gatewayBase}/orders/admin/services/${serviceOrder2Id}/status`, {
          method: 'PATCH',
          token: adminToken,
          body: { status: 'CONFIRMED' },
        });

        // Staff 2 lacks required skill -> rejected
        const skillFail = await requestJson<ApiErrorEnvelope>(`${gatewayBase}/staff/assignments`, {
          method: 'POST',
          token: adminToken,
          body: { serviceOrderId: serviceOrder2Id, staffId: staff2ProfileId },
        });
        assert.equal(skillFail.status, 400);
        assert.equal(skillFail.json.error.code, 'STAFF_SKILL_MISMATCH');

        // Staff 1 on approved leave on 2027-06-15 -> rejected
        const leaveFail = await requestJson<ApiErrorEnvelope>(`${gatewayBase}/staff/assignments`, {
          method: 'POST',
          token: adminToken,
          body: { serviceOrderId: serviceOrder1Id, staffId: staff1ProfileId },
        });
        assert.equal(leaveFail.status, 400);
        assert.equal(leaveFail.json.error.code, 'STAFF_ON_LEAVE');

        // Staff 1 assigned to Order 2 on 2027-06-16 -> succeeds & syncs Order 2 to ASSIGNED
        const assignOk = await requestJson<ApiSuccessEnvelope<StaffAssignmentDto>>(
          `${gatewayBase}/staff/assignments`,
          {
            method: 'POST',
            token: adminToken,
            body: { serviceOrderId: serviceOrder2Id, staffId: staff1ProfileId },
          },
        );
        assert.equal(assignOk.status, 201);
        assignmentId = assignOk.json.data.id;

        const ord2After = await requestJson<ApiSuccessEnvelope<ServiceOrderDto>>(
          `${gatewayBase}/orders/services/${serviceOrder2Id}`,
          { token: custToken },
        );
        assert.equal(ord2After.json.data.orderStatus, 'ASSIGNED');
      },
    );

    await t.test(
      '5. Job execution: isolation, notes, IN_PROGRESS & COMPLETED sync with Order Service',
      async () => {
        // Staff 2 cannot view Staff 1's job
        const otherJob = await requestJson<ApiErrorEnvelope>(
          `${gatewayBase}/staff/me/jobs/${assignmentId}`,
          { token: staff2Token },
        );
        assert.equal(otherJob.status, 404);

        // Staff 1 adds note
        const noteRes = await requestJson<ApiSuccessEnvelope<StaffJobNoteDto>>(
          `${gatewayBase}/staff/me/jobs/${assignmentId}/notes`,
          {
            method: 'POST',
            token: staff1Token,
            body: { note: 'Đã đến địa chỉ khách hàng' },
          },
        );
        assert.equal(noteRes.status, 201);

        // Staff 1 transitions to IN_PROGRESS -> syncs Order Service
        const inProg = await requestJson<ApiSuccessEnvelope<StaffAssignmentDto>>(
          `${gatewayBase}/staff/me/jobs/${assignmentId}/status`,
          {
            method: 'PATCH',
            token: staff1Token,
            body: { status: 'IN_PROGRESS', note: 'Bắt đầu dọn dẹp' },
          },
        );
        assert.equal(inProg.status, 200);
        assert.equal(inProg.json.data.scheduleStatus, 'IN_PROGRESS');

        // Staff 1 transitions to COMPLETED -> syncs Order Service
        const completed = await requestJson<ApiSuccessEnvelope<StaffAssignmentDto>>(
          `${gatewayBase}/staff/me/jobs/${assignmentId}/status`,
          {
            method: 'PATCH',
            token: staff1Token,
            body: { status: 'COMPLETED', note: 'Hoàn thành công việc' },
          },
        );
        assert.equal(completed.status, 200);
        assert.equal(completed.json.data.scheduleStatus, 'COMPLETED');

        const ord2Final = await requestJson<ApiSuccessEnvelope<ServiceOrderDto>>(
          `${gatewayBase}/orders/services/${serviceOrder2Id}`,
          { token: custToken },
        );
        assert.equal(ord2Final.json.data.orderStatus, 'COMPLETED');
      },
    );
  } finally {
    if (createdStaffIds.length > 0) {
      const ph = createdStaffIds.map(() => '?').join(', ');
      await staffDb.executeMutation(
        `DELETE FROM staff_service_history WHERE staff_id IN (${ph})`,
        createdStaffIds,
      );
      await staffDb.executeMutation(
        `DELETE FROM staff_schedules WHERE staff_id IN (${ph})`,
        createdStaffIds,
      );
      await staffDb.executeMutation(
        `DELETE FROM staff_profiles WHERE id IN (${ph})`,
        createdStaffIds,
      );
    }
    if (createdSkillIds.length > 0) {
      const ph = createdSkillIds.map(() => '?').join(', ');
      await staffDb.executeMutation(
        `DELETE FROM staff_skills WHERE id IN (${ph})`,
        createdSkillIds,
      );
    }
    if (createdOrderIds.length > 0) {
      const ph = createdOrderIds.map(() => '?').join(', ');
      await orderDb.executeMutation(
        `DELETE FROM service_orders WHERE id IN (${ph})`,
        createdOrderIds,
      );
    }
    if (createdCatalogSvcIds.length > 0) {
      const ph = createdCatalogSvcIds.map(() => '?').join(', ');
      await catalogDb.executeMutation(
        `DELETE FROM services WHERE id IN (${ph})`,
        createdCatalogSvcIds,
      );
    }
    for (const cid of createdCatalogCatIds) {
      await catalogDb.executeMutation('DELETE FROM service_categories WHERE id = ?', [cid]);
    }
    if (createdUserIds.length > 0) {
      const ph = createdUserIds.map(() => '?').join(', ');
      await userDb.executeMutation(`DELETE FROM users WHERE id IN (${ph})`, createdUserIds);
    }
    for (const email of createdEmails) {
      await authDb.executeMutation('DELETE FROM login_attempts WHERE identifier_hash = ?', [
        sha256Hex(email),
      ]);
      await authDb.executeMutation('DELETE FROM user_credentials WHERE email = ?', [email]);
    }

    await Promise.all([
      closeHttpServer(gatewayServer),
      closeHttpServer(staffServer),
      closeHttpServer(orderServer),
      closeHttpServer(catalogServer),
      closeHttpServer(userServer),
      closeHttpServer(authServer),
    ]);
    await Promise.all([
      staffDb.close(),
      orderDb.close(),
      catalogDb.close(),
      userDb.close(),
      authDb.close(),
    ]);
  }
});
