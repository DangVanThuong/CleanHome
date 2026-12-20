import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import jwt from 'jsonwebtoken';
import type {
  ApiErrorEnvelope,
  ApiSuccessEnvelope,
  AuthTokensDto,
  AuthUserDto,
  UserAddressDto,
  UserProfileDto,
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
  createUserDatabase,
  createUserServiceApp,
} from '../backend/services/user-service/src/index.js';

loadMonorepoEnv();

async function requestJson<T>(
  url: string,
  options: { method?: string; token?: string; body?: unknown } = {},
): Promise<{ status: number; json: T }> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  const method = options.method ?? 'GET';
  const res = await fetch(url, {
    method,
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const json = (await res.json()) as T;
  return { status: res.status, json };
}

function closeHttpServer(server: Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}

test('User Service & API Gateway E2E Suite (Profiles, Addresses, Default Transaction, Ownership Isolation, JWT & ADMIN RBAC)', async (t) => {
  const authDb: IsolatedMysqlDatabase = createAuthDatabase();
  const userDb: IsolatedMysqlDatabase = createUserDatabase();
  const authConfig = readAuthServiceConfig();
  const jwtConfig = readJwtAuthConfig();

  const authApp = createAuthServiceApp(authDb, { config: authConfig });
  const authServer = authApp.listen(0);
  const authPort = (authServer.address() as AddressInfo).port;
  const authBaseUrl = `http://127.0.0.1:${authPort}`;

  const userApp = createUserServiceApp(userDb, { jwtConfig });
  const userServer = userApp.listen(0);
  const userPort = (userServer.address() as AddressInfo).port;
  const userBaseUrl = `http://127.0.0.1:${userPort}`;

  const gatewayApp = createGatewayApp({
    authServiceUrl: authBaseUrl,
    userServiceUrl: userBaseUrl,
    jwt: jwtConfig,
  });
  const gatewayServer = gatewayApp.listen(0);
  const gatewayPort = (gatewayServer.address() as AddressInfo).port;
  const gatewayAuthUrl = `http://127.0.0.1:${gatewayPort}/api/v1/auth`;
  const gatewayUsersUrl = `http://127.0.0.1:${gatewayPort}/api/v1/users`;

  const runId = randomUUID().slice(0, 8).toLowerCase();
  const userAEmail = `usera.${runId}@cleanhome.test`;
  const userBEmail = `userb.${runId}@cleanhome.test`;
  const staffEmail = `staff.u.${runId}@cleanhome.test`;
  const adminEmail = `admin.u.${runId}@cleanhome.test`;
  const createdEmails = [userAEmail, userBEmail, staffEmail, adminEmail];
  const createdUserIds: number[] = [];

  const phoneBase = String(Math.floor(10000000 + Math.random() * 89999999));
  const userAPhone = `09${phoneBase}`;
  const userBPhone = `03${phoneBase}`;

  let userAId = 0;
  let userBId = 0;
  let userAToken = '';
  let userBToken = '';
  let staffToken = '';
  let adminToken = '';

  try {
    await t.test(
      '1. Reject requests without JWT or with invalid/expired JWT across User endpoints',
      async () => {
        const missingJwt = await requestJson<ApiErrorEnvelope>(`${gatewayUsersUrl}/me`);
        assert.equal(missingJwt.status, 401);
        assert.equal(missingJwt.json.error.code, 'AUTH_TOKEN_REQUIRED');

        const missingAddrJwt = await requestJson<ApiErrorEnvelope>(
          `${gatewayUsersUrl}/me/addresses`,
        );
        assert.equal(missingAddrJwt.status, 401);
        assert.equal(missingAddrJwt.json.error.code, 'AUTH_TOKEN_REQUIRED');

        const malformedJwt = await requestJson<ApiErrorEnvelope>(`${gatewayUsersUrl}/me`, {
          token: 'not.a.valid.jwt',
        });
        assert.equal(malformedJwt.status, 401);
        assert.equal(malformedJwt.json.error.code, 'INVALID_AUTH_HEADER');

        const forgedToken = jwt.sign(
          { email: userAEmail, role: 'CUSTOMER', typ: 'access' },
          'wrong_secret_that_is_at_least_32_characters_long!',
          {
            algorithm: 'HS256',
            issuer: authConfig.jwtIssuer,
            audience: authConfig.jwtAudience,
            subject: '999999',
            jwtid: randomUUID(),
            expiresIn: '15m',
          },
        );
        const forgedRes = await requestJson<ApiErrorEnvelope>(`${gatewayUsersUrl}/me`, {
          token: forgedToken,
        });
        assert.equal(forgedRes.status, 401);
        assert.equal(forgedRes.json.error.code, 'INVALID_ACCESS_TOKEN');

        const expiredToken = jwt.sign(
          { email: userAEmail, role: 'CUSTOMER', typ: 'access' },
          authConfig.jwtAccessSecret,
          {
            algorithm: 'HS256',
            issuer: authConfig.jwtIssuer,
            audience: authConfig.jwtAudience,
            subject: '999999',
            jwtid: randomUUID(),
            expiresIn: -30,
          },
        );
        const expiredRes = await requestJson<ApiErrorEnvelope>(`${gatewayUsersUrl}/me`, {
          token: expiredToken,
        });
        assert.equal(expiredRes.status, 401);
        assert.equal(expiredRes.json.error.code, 'ACCESS_TOKEN_EXPIRED');

        // Direct User Service call without JWT is also rejected (defense-in-depth)
        const directNoJwt = await requestJson<ApiErrorEnvelope>(`${userBaseUrl}/api/v1/users/me`);
        assert.equal(directNoJwt.status, 401);
        assert.equal(directNoJwt.json.error.code, 'AUTH_TOKEN_REQUIRED');
      },
    );

    await t.test(
      '2. Database Isolation: ch_user_svc cannot read cleanhome_auth and Auth routes remain intact',
      async () => {
        await assert.rejects(
          () => userDb.queryRows('SELECT * FROM cleanhome_auth.user_credentials LIMIT 1'),
          (err: unknown) => {
            const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
            return code === 'ER_TABLEACCESS_DENIED_ERROR' || code === 'ER_DBACCESS_DENIED_ERROR';
          },
        );

        // Register User A & User B via existing Gateway Auth routes
        const regA = await requestJson<ApiSuccessEnvelope<{ user: AuthUserDto }>>(
          `${gatewayAuthUrl}/register`,
          {
            method: 'POST',
            body: { email: userAEmail, password: 'UserAPass123' },
          },
        );
        assert.equal(regA.status, 201);
        userAId = regA.json.data.user.id;
        createdUserIds.push(userAId);

        const regB = await requestJson<ApiSuccessEnvelope<{ user: AuthUserDto }>>(
          `${gatewayAuthUrl}/register`,
          {
            method: 'POST',
            body: { email: userBEmail, password: 'UserBPass123' },
          },
        );
        assert.equal(regB.status, 201);
        userBId = regB.json.data.user.id;
        createdUserIds.push(userBId);

        // Provision STAFF and ADMIN accounts in cleanhome_auth for RBAC tests
        const roles = await authDb.queryRows<RowDataPacket[]>('SELECT id, code FROM roles');
        const roleMap = new Map(roles.map((r) => [String(r.code), Number(r.id)]));
        const staffHash = await hashPasswordBcrypt('StaffPass123', authConfig.bcryptSaltRounds);
        const adminHash = await hashPasswordBcrypt('AdminPass123', authConfig.bcryptSaltRounds);

        await authDb.executeMutation(
          `INSERT INTO user_credentials (email, password_hash, password_algo, role_id, account_status)
           VALUES (?, ?, 'bcrypt', ?, 'ACTIVE'), (?, ?, 'bcrypt', ?, 'ACTIVE')`,
          [
            staffEmail,
            staffHash,
            roleMap.get('STAFF')!,
            adminEmail,
            adminHash,
            roleMap.get('ADMIN')!,
          ],
        );

        const loginA = await requestJson<ApiSuccessEnvelope<AuthTokensDto>>(
          `${gatewayAuthUrl}/login`,
          { method: 'POST', body: { email: userAEmail, password: 'UserAPass123' } },
        );
        const loginB = await requestJson<ApiSuccessEnvelope<AuthTokensDto>>(
          `${gatewayAuthUrl}/login`,
          { method: 'POST', body: { email: userBEmail, password: 'UserBPass123' } },
        );
        const loginStaff = await requestJson<ApiSuccessEnvelope<AuthTokensDto>>(
          `${gatewayAuthUrl}/login`,
          { method: 'POST', body: { email: staffEmail, password: 'StaffPass123' } },
        );
        const loginAdmin = await requestJson<ApiSuccessEnvelope<AuthTokensDto>>(
          `${gatewayAuthUrl}/login`,
          { method: 'POST', body: { email: adminEmail, password: 'AdminPass123' } },
        );

        assert.equal(loginA.status, 200);
        assert.equal(loginB.status, 200);
        assert.equal(loginStaff.status, 200);
        assert.equal(loginAdmin.status, 200);

        userAToken = loginA.json.data.accessToken;
        userBToken = loginB.json.data.accessToken;
        staffToken = loginStaff.json.data.accessToken;
        adminToken = loginAdmin.json.data.accessToken;
        createdUserIds.push(loginStaff.json.data.user.id, loginAdmin.json.data.user.id);
      },
    );

    await t.test(
      '3. GET & PATCH /api/v1/users/me: View and update fullName, phone, dateOfBirth, gender, and avatarUrl',
      async () => {
        // Initial profile auto-provisioned from verified JWT claims
        const initialRes = await requestJson<ApiSuccessEnvelope<UserProfileDto>>(
          `${gatewayUsersUrl}/me`,
          { token: userAToken },
        );
        assert.equal(initialRes.status, 200);
        assert.equal(initialRes.json.data.id, userAId);
        assert.equal(initialRes.json.data.email, userAEmail);
        assert.equal(initialRes.json.data.role, 'CUSTOMER');
        assert.equal(initialRes.json.data.gender, 'UNSPECIFIED');
        assert.equal(initialRes.json.data.phone, null);

        // Update fullName, phone, dateOfBirth, gender
        const updateRes = await requestJson<ApiSuccessEnvelope<UserProfileDto>>(
          `${gatewayUsersUrl}/me`,
          {
            method: 'PATCH',
            token: userAToken,
            body: {
              fullName: 'Nguyễn Minh Anh',
              phone: userAPhone,
              dateOfBirth: '1998-06-15',
              gender: 'FEMALE',
            },
          },
        );
        assert.equal(updateRes.status, 200);
        assert.equal(updateRes.json.data.fullName, 'Nguyễn Minh Anh');
        assert.equal(updateRes.json.data.phone, userAPhone);
        assert.equal(updateRes.json.data.dateOfBirth, '1998-06-15');
        assert.equal(updateRes.json.data.gender, 'FEMALE');

        // Update avatarUrl independently without clobbering other fields
        const avatarRes = await requestJson<ApiSuccessEnvelope<UserProfileDto>>(
          `${gatewayUsersUrl}/me`,
          {
            method: 'PATCH',
            token: userAToken,
            body: {
              avatarUrl: 'https://cdn.cleanhome.vn/avatars/user-a.png',
            },
          },
        );
        assert.equal(avatarRes.status, 200);
        assert.equal(avatarRes.json.data.avatarUrl, 'https://cdn.cleanhome.vn/avatars/user-a.png');
        assert.equal(avatarRes.json.data.fullName, 'Nguyễn Minh Anh');
        assert.equal(avatarRes.json.data.phone, userAPhone);

        // Also update User B profile
        const updateBRes = await requestJson<ApiSuccessEnvelope<UserProfileDto>>(
          `${gatewayUsersUrl}/me`,
          {
            method: 'PATCH',
            token: userBToken,
            body: {
              fullName: 'Trần Quốc Bảo',
              phone: userBPhone,
              gender: 'MALE',
            },
          },
        );
        assert.equal(updateBRes.status, 200);
        assert.equal(updateBRes.json.data.id, userBId);

        // Duplicate phone across users returns 409
        const dupPhoneRes = await requestJson<ApiErrorEnvelope>(`${gatewayUsersUrl}/me`, {
          method: 'PATCH',
          token: userBToken,
          body: { phone: userAPhone },
        });
        assert.equal(dupPhoneRes.status, 409);
        assert.equal(dupPhoneRes.json.error.code, 'PHONE_ALREADY_EXISTS');
      },
    );

    await t.test(
      '4. Input validation & untrusted client userId/role injection rejection',
      async () => {
        const badPayloads: unknown[] = [
          {}, // Empty patch
          { userId: userBId, fullName: 'Spoof Attempt' }, // Untrusted userId field
          { id: userBId, fullName: 'Spoof Attempt' }, // Untrusted id field
          { role: 'ADMIN', fullName: 'Role Escalation' }, // Untrusted role field
          { phone: '12345' }, // Invalid phone format
          { dateOfBirth: '2099-01-01' }, // Future date
          { dateOfBirth: '2024-02-30' }, // Impossible calendar date
          { gender: 'UNKNOWN_GENDER' }, // Invalid enum
          { avatarUrl: 'javascript:alert(1)' }, // Non-http(s) URL scheme
        ];

        for (const payload of badPayloads) {
          const res = await requestJson<ApiErrorEnvelope>(`${gatewayUsersUrl}/me`, {
            method: 'PATCH',
            token: userAToken,
            body: payload,
          });
          assert.equal(res.status, 400);
          assert.equal(res.json.error.code, 'VALIDATION_ERROR');
        }

        // Invalid address payloads
        const badAddresses: unknown[] = [
          {
            userId: userBId,
            recipientName: 'Nguyễn Minh Anh',
            phone: userAPhone,
            province: 'TP. Hồ Chí Minh',
            district: 'Quận 1',
            ward: 'Phường Bến Nghé',
            streetAddress: '12 Lê Lợi',
          },
          {
            recipientName: 'A', // Too short
            phone: userAPhone,
            province: 'TP. Hồ Chí Minh',
            district: 'Quận 1',
            ward: 'Phường Bến Nghé',
            streetAddress: '12 Lê Lợi',
          },
          {
            recipientName: 'Nguyễn Minh Anh',
            phone: 'abc123', // Invalid phone
            province: 'TP. Hồ Chí Minh',
            district: 'Quận 1',
            ward: 'Phường Bến Nghé',
            streetAddress: '12 Lê Lợi',
          },
        ];

        for (const payload of badAddresses) {
          const res = await requestJson<ApiErrorEnvelope>(`${gatewayUsersUrl}/me/addresses`, {
            method: 'POST',
            token: userAToken,
            body: payload,
          });
          assert.equal(res.status, 400);
          assert.equal(res.json.error.code, 'VALIDATION_ERROR');
        }
      },
    );

    let userAAddress1Id = 0;
    let userAAddress2Id = 0;
    let userAAddress3Id = 0;

    await t.test(
      '5. Address CRUD & single-default transactional invariant for User A',
      async () => {
        // First address auto-becomes default even when isDefault is false
        const create1 = await requestJson<ApiSuccessEnvelope<UserAddressDto>>(
          `${gatewayUsersUrl}/me/addresses`,
          {
            method: 'POST',
            token: userAToken,
            body: {
              recipientName: 'Nguyễn Minh Anh',
              phone: '0901234567',
              province: 'TP. Hồ Chí Minh',
              district: 'Quận 1',
              ward: 'Phường Bến Nghé',
              streetAddress: '15 Nguyễn Huệ',
              note: 'Gọi trước 15 phút khi đến',
              isDefault: false,
            },
          },
        );
        assert.equal(create1.status, 201);
        assert.equal(create1.json.data.userId, userAId);
        assert.equal(create1.json.data.isDefault, true);
        assert.equal(create1.json.data.note, 'Gọi trước 15 phút khi đến');
        userAAddress1Id = create1.json.data.id;

        // Second address with isDefault: false keeps first address as default
        const create2 = await requestJson<ApiSuccessEnvelope<UserAddressDto>>(
          `${gatewayUsersUrl}/me/addresses`,
          {
            method: 'POST',
            token: userAToken,
            body: {
              recipientName: 'Nguyễn Minh Anh (Công ty)',
              phone: '0901234568',
              province: 'TP. Hồ Chí Minh',
              district: 'Quận 3',
              ward: 'Phường Võ Thị Sáu',
              streetAddress: '120 Điện Biên Phủ',
              note: 'Tầng 8 tòa nhà A',
              isDefault: false,
            },
          },
        );
        assert.equal(create2.status, 201);
        assert.equal(create2.json.data.isDefault, false);
        userAAddress2Id = create2.json.data.id;

        // Third address with isDefault: true atomically switches default to address 3
        const create3 = await requestJson<ApiSuccessEnvelope<UserAddressDto>>(
          `${gatewayUsersUrl}/me/addresses`,
          {
            method: 'POST',
            token: userAToken,
            body: {
              recipientName: 'Bố mẹ Minh Anh',
              phone: '0901234569',
              province: 'TP. Hồ Chí Minh',
              district: 'Quận 7',
              ward: 'Phường Tân Phong',
              streetAddress: '88 Nguyễn Văn Linh',
              note: 'Căn hộ B12-05',
              isDefault: true,
            },
          },
        );
        assert.equal(create3.status, 201);
        assert.equal(create3.json.data.isDefault, true);
        userAAddress3Id = create3.json.data.id;

        // List addresses -> exactly 3 addresses and strictly 1 default (address 3)
        const list1 = await requestJson<ApiSuccessEnvelope<UserAddressDto[]>>(
          `${gatewayUsersUrl}/me/addresses`,
          { token: userAToken },
        );
        assert.equal(list1.status, 200);
        assert.equal(list1.json.data.length, 3);
        const defaultsAfterCreate = list1.json.data.filter((a) => a.isDefault);
        assert.equal(defaultsAfterCreate.length, 1);
        assert.equal(defaultsAfterCreate[0].id, userAAddress3Id);

        // PATCH /api/v1/users/me/addresses/:id -> update address 2 details
        const patch2 = await requestJson<ApiSuccessEnvelope<UserAddressDto>>(
          `${gatewayUsersUrl}/me/addresses/${userAAddress2Id}`,
          {
            method: 'PATCH',
            token: userAToken,
            body: {
              streetAddress: '200 Điện Biên Phủ',
              note: 'Lễ tân sảnh chính',
            },
          },
        );
        assert.equal(patch2.status, 200);
        assert.equal(patch2.json.data.streetAddress, '200 Điện Biên Phủ');
        assert.equal(patch2.json.data.note, 'Lễ tân sảnh chính');
        assert.ok(patch2.json.data.fullAddress.startsWith('200 Điện Biên Phủ'));

        // PATCH /api/v1/users/me/addresses/:id/default -> switch default to address 2
        const setDefault2 = await requestJson<ApiSuccessEnvelope<UserAddressDto>>(
          `${gatewayUsersUrl}/me/addresses/${userAAddress2Id}/default`,
          {
            method: 'PATCH',
            token: userAToken,
          },
        );
        assert.equal(setDefault2.status, 200);
        assert.equal(setDefault2.json.data.isDefault, true);

        // Verify strictly 1 default row in cleanhome_user.user_addresses
        const dbDefaultRows = await userDb.queryRows<RowDataPacket[]>(
          `SELECT id FROM user_addresses WHERE user_id = ? AND deleted_at IS NULL AND is_default = 1`,
          [userAId],
        );
        assert.equal(dbDefaultRows.length, 1);
        assert.equal(Number(dbDefaultRows[0].id), userAAddress2Id);
      },
    );

    await t.test(
      '6. Cross-user isolation: User B cannot view, update, delete, or set default on User A addresses',
      async () => {
        // User B sees empty list for their own addresses
        const listB = await requestJson<ApiSuccessEnvelope<UserAddressDto[]>>(
          `${gatewayUsersUrl}/me/addresses`,
          { token: userBToken },
        );
        assert.equal(listB.status, 200);
        assert.equal(listB.json.data.length, 0);

        // User B tries PATCH on User A's address -> 404
        const patchAttack = await requestJson<ApiErrorEnvelope>(
          `${gatewayUsersUrl}/me/addresses/${userAAddress1Id}`,
          {
            method: 'PATCH',
            token: userBToken,
            body: { streetAddress: '999 Hacked Street' },
          },
        );
        assert.equal(patchAttack.status, 404);
        assert.equal(patchAttack.json.error.code, 'ADDRESS_NOT_FOUND');

        // User B tries PATCH /:id/default on User A's address -> 404
        const defaultAttack = await requestJson<ApiErrorEnvelope>(
          `${gatewayUsersUrl}/me/addresses/${userAAddress1Id}/default`,
          {
            method: 'PATCH',
            token: userBToken,
          },
        );
        assert.equal(defaultAttack.status, 404);
        assert.equal(defaultAttack.json.error.code, 'ADDRESS_NOT_FOUND');

        // User B tries DELETE on User A's address -> 404
        const deleteAttack = await requestJson<ApiErrorEnvelope>(
          `${gatewayUsersUrl}/me/addresses/${userAAddress2Id}`,
          {
            method: 'DELETE',
            token: userBToken,
          },
        );
        assert.equal(deleteAttack.status, 404);
        assert.equal(deleteAttack.json.error.code, 'ADDRESS_NOT_FOUND');

        // Verify User A's addresses were NOT modified or deleted
        const listAAfter = await requestJson<ApiSuccessEnvelope<UserAddressDto[]>>(
          `${gatewayUsersUrl}/me/addresses`,
          { token: userAToken },
        );
        assert.equal(listAAfter.json.data.length, 3);
        const addr1 = listAAfter.json.data.find((a) => a.id === userAAddress1Id);
        assert.equal(addr1?.streetAddress, '15 Nguyễn Huệ');
      },
    );

    await t.test(
      '7. DELETE /api/v1/users/me/addresses/:id soft-deletes address & promotes another default if needed',
      async () => {
        // Delete current default address (userAAddress2Id)
        const delRes = await requestJson<ApiSuccessEnvelope<{ deleted: boolean; id: number }>>(
          `${gatewayUsersUrl}/me/addresses/${userAAddress2Id}`,
          {
            method: 'DELETE',
            token: userAToken,
          },
        );
        assert.equal(delRes.status, 200);
        assert.equal(delRes.json.data.deleted, true);
        assert.equal(delRes.json.data.id, userAAddress2Id);

        // Deleting already-deleted address returns 404
        const delAgain = await requestJson<ApiErrorEnvelope>(
          `${gatewayUsersUrl}/me/addresses/${userAAddress2Id}`,
          {
            method: 'DELETE',
            token: userAToken,
          },
        );
        assert.equal(delAgain.status, 404);

        // Remaining active addresses = 2, and exactly 1 was promoted to default
        const listAfterDel = await requestJson<ApiSuccessEnvelope<UserAddressDto[]>>(
          `${gatewayUsersUrl}/me/addresses`,
          { token: userAToken },
        );
        assert.equal(listAfterDel.status, 200);
        assert.equal(listAfterDel.json.data.length, 2);
        const defaults = listAfterDel.json.data.filter((a) => a.isDefault);
        assert.equal(defaults.length, 1);
      },
    );

    await t.test(
      '8. GET /api/v1/users/:id RBAC: CUSTOMER and STAFF receive 403; ADMIN succeeds',
      async () => {
        // CUSTOMER cannot access GET /api/v1/users/:id (even for own ID or another user's ID)
        const custRes = await requestJson<ApiErrorEnvelope>(`${gatewayUsersUrl}/${userBId}`, {
          token: userAToken,
        });
        assert.equal(custRes.status, 403);
        assert.equal(custRes.json.error.code, 'FORBIDDEN_ROLE');

        // STAFF cannot access GET /api/v1/users/:id
        const staffRes = await requestJson<ApiErrorEnvelope>(`${gatewayUsersUrl}/${userAId}`, {
          token: staffToken,
        });
        assert.equal(staffRes.status, 403);
        assert.equal(staffRes.json.error.code, 'FORBIDDEN_ROLE');

        // Direct User Service call by CUSTOMER also returns 403 (defense-in-depth)
        const directCustRes = await requestJson<ApiErrorEnvelope>(
          `${userBaseUrl}/api/v1/users/${userBId}`,
          { token: userAToken },
        );
        assert.equal(directCustRes.status, 403);
        assert.equal(directCustRes.json.error.code, 'FORBIDDEN_ROLE');

        // ADMIN can inspect User A profile by ID
        const adminRes = await requestJson<ApiSuccessEnvelope<UserProfileDto>>(
          `${gatewayUsersUrl}/${userAId}`,
          { token: adminToken },
        );
        assert.equal(adminRes.status, 200);
        assert.equal(adminRes.json.data.id, userAId);
        assert.equal(adminRes.json.data.email, userAEmail);
        assert.equal(adminRes.json.data.fullName, 'Nguyễn Minh Anh');

        // ADMIN receives 404 for non-existent user ID and 400 for invalid ID parameter
        const notFoundRes = await requestJson<ApiErrorEnvelope>(`${gatewayUsersUrl}/99999999`, {
          token: adminToken,
        });
        assert.equal(notFoundRes.status, 404);
        assert.equal(notFoundRes.json.error.code, 'USER_NOT_FOUND');

        const badIdRes = await requestJson<ApiErrorEnvelope>(`${gatewayUsersUrl}/abc`, {
          token: adminToken,
        });
        assert.equal(badIdRes.status, 400);
        assert.equal(badIdRes.json.error.code, 'VALIDATION_ERROR');
      },
    );
  } finally {
    if (createdUserIds.length > 0) {
      const placeholders = createdUserIds.map(() => '?').join(', ');
      await userDb.executeMutation(
        `DELETE FROM users WHERE id IN (${placeholders})`,
        createdUserIds,
      );
    }
    for (const email of createdEmails) {
      await authDb.executeMutation('DELETE FROM login_attempts WHERE identifier_hash = ?', [
        sha256Hex(email),
      ]);
      await authDb.executeMutation('DELETE FROM user_credentials WHERE email = ?', [email]);
    }
    await Promise.all([
      closeHttpServer(gatewayServer),
      closeHttpServer(userServer),
      closeHttpServer(authServer),
    ]);
    await Promise.all([userDb.close(), authDb.close()]);
  }
});
