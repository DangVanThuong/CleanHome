import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import type {
  ApiErrorEnvelope,
  ApiSuccessEnvelope,
  AuthTokensDto,
  AuthUserDto,
} from '@cleanhome/contracts';
import {
  type IsolatedMysqlDatabase,
  type RowDataPacket,
  createMicroserviceApp,
  loadMonorepoEnv,
  readJwtAuthConfig,
  requireJwtAuth,
  requireRoles,
} from '@cleanhome/shared';
import { createGatewayApp } from '../backend/api-gateway/src/index.js';
import {
  createAuthDatabase,
  createAuthServiceApp,
  hashPasswordBcrypt,
  readAuthServiceConfig,
  sha256Hex,
} from '../backend/services/auth-service/src/index.js';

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
  const res = await fetch(url, {
    method: options.method ?? 'POST',
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const json = (await res.json()) as T;
  return { status: res.status, json };
}

function closeHttpServer(server: Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}

test('Auth Service & API Gateway E2E Suite (Authentication, Rotation, Reuse Detection, RBAC & Password Flows)', async (t) => {
  const authDb: IsolatedMysqlDatabase = createAuthDatabase();
  const authConfig = readAuthServiceConfig();
  const jwtConfig = readJwtAuthConfig();

  const capturedResetTokens = new Map<string, string>();
  const authApp = createAuthServiceApp(authDb, {
    config: authConfig,
    onPasswordResetIssued: ({ email, resetToken }) => {
      capturedResetTokens.set(email, resetToken);
    },
  });
  const authServer = authApp.listen(0);
  const authPort = (authServer.address() as AddressInfo).port;
  const authBaseUrl = `http://127.0.0.1:${authPort}`;

  const gatewayApp = createGatewayApp({
    authServiceUrl: authBaseUrl,
    jwt: jwtConfig,
  });
  const gatewayServer = gatewayApp.listen(0);
  const gatewayPort = (gatewayServer.address() as AddressInfo).port;
  const gatewayAuthUrl = `http://127.0.0.1:${gatewayPort}/api/v1/auth`;

  // Auxiliary protected resource app demonstrating reusable JWT + RBAC middleware across services
  const rbacDemoApp = createMicroserviceApp({
    service: 'order-service',
    responsibility: 'RBAC verification fixture app',
    registerRoutes(app: express.Express) {
      const authGuard = requireJwtAuth(jwtConfig);
      app.get('/customer-only', authGuard, requireRoles('CUSTOMER'), (req, res) => {
        res.status(200).json({ data: { role: req.authUser?.role, userId: req.authUser?.userId } });
      });
      app.get('/staff-or-admin', authGuard, requireRoles('STAFF', 'ADMIN'), (req, res) => {
        res.status(200).json({ data: { role: req.authUser?.role } });
      });
      app.get('/admin-only', authGuard, requireRoles('ADMIN'), (req, res) => {
        res.status(200).json({ data: { role: req.authUser?.role } });
      });
    },
  });
  const rbacServer = rbacDemoApp.listen(0);
  const rbacBaseUrl = `http://127.0.0.1:${(rbacServer.address() as AddressInfo).port}`;

  const runId = randomUUID().slice(0, 8).toLowerCase();
  const customerEmail = `cust.${runId}@cleanhome.test`;
  const staffEmail = `staff.${runId}@cleanhome.test`;
  const adminEmail = `admin.${runId}@cleanhome.test`;
  const createdEmails = [customerEmail, staffEmail, adminEmail];

  try {
    await t.test('1. Existing Gateway health endpoint remains unaffected', async () => {
      const res = await fetch(`http://127.0.0.1:${gatewayPort}/health/live`);
      assert.equal(res.status, 200);
    });

    await t.test('2. CUSTOMER cannot self-escalate role during registration', async () => {
      for (const payload of [
        { email: customerEmail, password: 'Password123', role: 'ADMIN' },
        { email: customerEmail, password: 'Password123', role: 'STAFF' },
        { email: customerEmail, password: 'Password123', roleId: 3 },
      ]) {
        const res = await requestJson<ApiErrorEnvelope>(`${gatewayAuthUrl}/register`, {
          body: payload,
        });
        assert.equal(res.status, 403);
        assert.equal(res.json.error.code, 'ROLE_ESCALATION_FORBIDDEN');
      }
    });

    let registeredCustomerId = 0;

    await t.test(
      '3. Register CUSTOMER succeeds (bcrypt hash stored, no sensitive fields leaked) & blocks duplicate email',
      async () => {
        const regRes = await requestJson<ApiSuccessEnvelope<{ user: AuthUserDto }>>(
          `${gatewayAuthUrl}/register`,
          {
            body: {
              email: `  ${customerEmail.toUpperCase()}  `,
              password: 'CleanUser123',
            },
          },
        );
        assert.equal(regRes.status, 201);
        assert.equal(regRes.json.data.user.email, customerEmail);
        assert.equal(regRes.json.data.user.role, 'CUSTOMER');
        assert.equal('passwordHash' in regRes.json.data.user, false);
        registeredCustomerId = regRes.json.data.user.id;

        // Verify bcrypt hash in MySQL
        const rows = await authDb.queryRows<RowDataPacket[]>(
          'SELECT password_hash, password_algo FROM user_credentials WHERE user_id = ?',
          [registeredCustomerId],
        );
        assert.equal(rows[0].password_algo, 'bcrypt');
        assert.ok(String(rows[0].password_hash).startsWith('$2b$'));
        assert.notEqual(rows[0].password_hash, 'CleanUser123');

        // Duplicate email registration returns 409
        const dupRes = await requestJson<ApiErrorEnvelope>(`${gatewayAuthUrl}/register`, {
          body: {
            email: customerEmail,
            password: 'CleanUser123',
          },
        });
        assert.equal(dupRes.status, 409);
        assert.equal(dupRes.json.error.code, 'EMAIL_ALREADY_EXISTS');
      },
    );

    await t.test(
      '4. Login fails with wrong password and succeeds with valid password (hashed refresh token in DB)',
      async () => {
        const wrongRes = await requestJson<ApiErrorEnvelope>(`${gatewayAuthUrl}/login`, {
          body: { email: customerEmail, password: 'WrongPassword999' },
        });
        assert.equal(wrongRes.status, 401);
        assert.equal(wrongRes.json.error.code, 'INVALID_CREDENTIALS');

        const okRes = await requestJson<ApiSuccessEnvelope<AuthTokensDto>>(
          `${gatewayAuthUrl}/login`,
          {
            body: { email: customerEmail, password: 'CleanUser123' },
          },
        );
        assert.equal(okRes.status, 200);
        assert.ok(okRes.json.data.accessToken);
        assert.ok(okRes.json.data.refreshToken);
        assert.equal(okRes.json.data.user.role, 'CUSTOMER');

        // Ensure refresh token is stored as SHA-256 hash, never raw token
        const expectedHash = sha256Hex(okRes.json.data.refreshToken);
        const tokenRows = await authDb.queryRows<RowDataPacket[]>(
          'SELECT token_hash FROM refresh_tokens WHERE user_id = ? ORDER BY id DESC LIMIT 1',
          [registeredCustomerId],
        );
        assert.equal(tokenRows[0].token_hash, expectedHash);
      },
    );

    await t.test('5. Expired or invalid Access Token is rejected by API Gateway', async () => {
      const expiredToken = jwt.sign(
        { email: customerEmail, role: 'CUSTOMER', typ: 'access' },
        authConfig.jwtAccessSecret,
        {
          algorithm: 'HS256',
          issuer: authConfig.jwtIssuer,
          audience: authConfig.jwtAudience,
          subject: String(registeredCustomerId),
          jwtid: randomUUID(),
          expiresIn: -10,
        },
      );

      const expRes = await requestJson<ApiErrorEnvelope>(`${gatewayAuthUrl}/logout-all`, {
        token: expiredToken,
        body: {},
      });
      assert.equal(expRes.status, 401);
      assert.equal(expRes.json.error.code, 'ACCESS_TOKEN_EXPIRED');

      const forgedToken = jwt.sign(
        { email: customerEmail, role: 'ADMIN', typ: 'access' },
        'wrong_secret_that_is_at_least_32_characters_long!',
        {
          algorithm: 'HS256',
          issuer: authConfig.jwtIssuer,
          audience: authConfig.jwtAudience,
          subject: String(registeredCustomerId),
          jwtid: randomUUID(),
          expiresIn: '15m',
        },
      );

      const forgedRes = await requestJson<ApiErrorEnvelope>(`${gatewayAuthUrl}/logout-all`, {
        token: forgedToken,
        body: {},
      });
      assert.equal(forgedRes.status, 401);
      assert.equal(forgedRes.json.error.code, 'INVALID_ACCESS_TOKEN');
    });

    await t.test(
      '6. Refresh Token rotation & Reuse Detection revokes the entire session family',
      async () => {
        const loginRes = await requestJson<ApiSuccessEnvelope<AuthTokensDto>>(
          `${gatewayAuthUrl}/login`,
          {
            body: { email: customerEmail, password: 'CleanUser123' },
          },
        );
        const refreshToken1 = loginRes.json.data.refreshToken;

        // Rotate refreshToken1 -> refreshToken2
        const rotatedRes = await requestJson<ApiSuccessEnvelope<AuthTokensDto>>(
          `${gatewayAuthUrl}/refresh`,
          {
            body: { refreshToken: refreshToken1 },
          },
        );
        assert.equal(rotatedRes.status, 200);
        const refreshToken2 = rotatedRes.json.data.refreshToken;
        assert.notEqual(refreshToken2, refreshToken1);

        // Replay already-rotated refreshToken1 -> 401 REFRESH_TOKEN_REUSED + revokes session family!
        const reuseRes = await requestJson<ApiErrorEnvelope>(`${gatewayAuthUrl}/refresh`, {
          body: { refreshToken: refreshToken1 },
        });
        assert.equal(reuseRes.status, 401);
        assert.equal(reuseRes.json.error.code, 'REFRESH_TOKEN_REUSED');

        // Verify refreshToken2 in the same session family is now ALSO revoked!
        const afterReuseRes = await requestJson<ApiErrorEnvelope>(`${gatewayAuthUrl}/refresh`, {
          body: { refreshToken: refreshToken2 },
        });
        assert.equal(afterReuseRes.status, 401);
        assert.equal(afterReuseRes.json.error.code, 'REFRESH_TOKEN_REUSED');
      },
    );

    await t.test(
      '7. Logout single device & Logout all devices revoke refresh tokens properly',
      async () => {
        const device1 = await requestJson<ApiSuccessEnvelope<AuthTokensDto>>(
          `${gatewayAuthUrl}/login`,
          { body: { email: customerEmail, password: 'CleanUser123' } },
        );
        const device2 = await requestJson<ApiSuccessEnvelope<AuthTokensDto>>(
          `${gatewayAuthUrl}/login`,
          { body: { email: customerEmail, password: 'CleanUser123' } },
        );

        // Single logout on device1
        const logout1 = await requestJson<ApiSuccessEnvelope<{ loggedOut: boolean }>>(
          `${gatewayAuthUrl}/logout`,
          {
            token: device1.json.data.accessToken,
            body: { refreshToken: device1.json.data.refreshToken },
          },
        );
        assert.equal(logout1.status, 200);
        assert.equal(logout1.json.data.loggedOut, true);

        // device1 refresh token is now revoked
        const refresh1 = await requestJson<ApiErrorEnvelope>(`${gatewayAuthUrl}/refresh`, {
          body: { refreshToken: device1.json.data.refreshToken },
        });
        assert.equal(refresh1.status, 401);

        // device2 is still valid, open device3 and call logout-all
        const device3 = await requestJson<ApiSuccessEnvelope<AuthTokensDto>>(
          `${gatewayAuthUrl}/login`,
          { body: { email: customerEmail, password: 'CleanUser123' } },
        );

        const logoutAll = await requestJson<
          ApiSuccessEnvelope<{ loggedOutAll: boolean; revokedCount: number }>
        >(`${gatewayAuthUrl}/logout-all`, {
          token: device2.json.data.accessToken,
          body: {},
        });
        assert.equal(logoutAll.status, 200);
        assert.equal(logoutAll.json.data.loggedOutAll, true);
        assert.ok(logoutAll.json.data.revokedCount >= 2);

        for (const rt of [device2.json.data.refreshToken, device3.json.data.refreshToken]) {
          const res = await requestJson<ApiErrorEnvelope>(`${gatewayAuthUrl}/refresh`, {
            body: { refreshToken: rt },
          });
          assert.equal(res.status, 401);
        }
      },
    );

    await t.test('8. STAFF and ADMIN Role-Based Access Control (RBAC) enforcement', async () => {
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

      const custLogin = await requestJson<ApiSuccessEnvelope<AuthTokensDto>>(
        `${gatewayAuthUrl}/login`,
        { body: { email: customerEmail, password: 'CleanUser123' } },
      );
      const staffLogin = await requestJson<ApiSuccessEnvelope<AuthTokensDto>>(
        `${gatewayAuthUrl}/login`,
        { body: { email: staffEmail, password: 'StaffPass123' } },
      );
      const adminLogin = await requestJson<ApiSuccessEnvelope<AuthTokensDto>>(
        `${gatewayAuthUrl}/login`,
        { body: { email: adminEmail, password: 'AdminPass123' } },
      );

      assert.equal(staffLogin.json.data.user.role, 'STAFF');
      assert.equal(adminLogin.json.data.user.role, 'ADMIN');

      const custToken = custLogin.json.data.accessToken;
      const staffToken = staffLogin.json.data.accessToken;
      const adminToken = adminLogin.json.data.accessToken;

      // CUSTOMER accessing STAFF/ADMIN or ADMIN-only routes -> 403
      const custToStaff = await requestJson<ApiErrorEnvelope>(`${rbacBaseUrl}/staff-or-admin`, {
        method: 'GET',
        token: custToken,
      });
      assert.equal(custToStaff.status, 403);
      assert.equal(custToStaff.json.error.code, 'FORBIDDEN_ROLE');

      const custToAdmin = await requestJson<ApiErrorEnvelope>(`${rbacBaseUrl}/admin-only`, {
        method: 'GET',
        token: custToken,
      });
      assert.equal(custToAdmin.status, 403);

      // STAFF accessing STAFF/ADMIN -> 200; accessing ADMIN-only -> 403; accessing CUSTOMER-only -> 403
      const staffToStaff = await requestJson<ApiSuccessEnvelope<{ role: string }>>(
        `${rbacBaseUrl}/staff-or-admin`,
        { method: 'GET', token: staffToken },
      );
      assert.equal(staffToStaff.status, 200);
      assert.equal(staffToStaff.json.data.role, 'STAFF');

      const staffToAdmin = await requestJson<ApiErrorEnvelope>(`${rbacBaseUrl}/admin-only`, {
        method: 'GET',
        token: staffToken,
      });
      assert.equal(staffToAdmin.status, 403);

      const staffToCust = await requestJson<ApiErrorEnvelope>(`${rbacBaseUrl}/customer-only`, {
        method: 'GET',
        token: staffToken,
      });
      assert.equal(staffToCust.status, 403);

      // ADMIN accessing STAFF/ADMIN and ADMIN-only -> 200
      const adminToStaff = await requestJson<ApiSuccessEnvelope<{ role: string }>>(
        `${rbacBaseUrl}/staff-or-admin`,
        { method: 'GET', token: adminToken },
      );
      assert.equal(adminToStaff.status, 200);

      const adminToAdmin = await requestJson<ApiSuccessEnvelope<{ role: string }>>(
        `${rbacBaseUrl}/admin-only`,
        { method: 'GET', token: adminToken },
      );
      assert.equal(adminToAdmin.status, 200);
      assert.equal(adminToAdmin.json.data.role, 'ADMIN');
    });

    await t.test(
      '9. Change Password & Forgot/Reset Password flows work and revoke previous sessions',
      async () => {
        const loginBefore = await requestJson<ApiSuccessEnvelope<AuthTokensDto>>(
          `${gatewayAuthUrl}/login`,
          { body: { email: customerEmail, password: 'CleanUser123' } },
        );

        // Change password
        const changeRes = await requestJson<ApiSuccessEnvelope<{ passwordChanged: boolean }>>(
          `${gatewayAuthUrl}/change-password`,
          {
            token: loginBefore.json.data.accessToken,
            body: {
              currentPassword: 'CleanUser123',
              newPassword: 'NewCleanUser456',
            },
          },
        );
        assert.equal(changeRes.status, 200);
        assert.equal(changeRes.json.data.passwordChanged, true);

        // Old refresh token is revoked after password change
        const oldRefresh = await requestJson<ApiErrorEnvelope>(`${gatewayAuthUrl}/refresh`, {
          body: { refreshToken: loginBefore.json.data.refreshToken },
        });
        assert.equal(oldRefresh.status, 401);

        // Old password fails; new password succeeds
        const oldLogin = await requestJson<ApiErrorEnvelope>(`${gatewayAuthUrl}/login`, {
          body: { email: customerEmail, password: 'CleanUser123' },
        });
        assert.equal(oldLogin.status, 401);

        const newLogin = await requestJson<ApiSuccessEnvelope<AuthTokensDto>>(
          `${gatewayAuthUrl}/login`,
          { body: { email: customerEmail, password: 'NewCleanUser456' } },
        );
        assert.equal(newLogin.status, 200);

        // Forgot password -> no reset token leaked in HTTP response JSON
        const forgotRes = await requestJson<ApiSuccessEnvelope<{ message: string }>>(
          `${gatewayAuthUrl}/forgot-password`,
          { body: { email: customerEmail } },
        );
        assert.equal(forgotRes.status, 200);
        assert.equal('resetToken' in forgotRes.json.data, false);

        const issuedResetToken = capturedResetTokens.get(customerEmail);
        assert.ok(issuedResetToken, 'Expected password reset hook to capture issued token');

        // Reset password using issued token
        const resetRes = await requestJson<ApiSuccessEnvelope<{ passwordReset: boolean }>>(
          `${gatewayAuthUrl}/reset-password`,
          {
            body: {
              token: issuedResetToken,
              newPassword: 'ResetCleanUser789',
            },
          },
        );
        assert.equal(resetRes.status, 200);
        assert.equal(resetRes.json.data.passwordReset, true);

        // Reusing the same reset token a second time is rejected
        const reuseResetRes = await requestJson<ApiErrorEnvelope>(
          `${gatewayAuthUrl}/reset-password`,
          {
            body: {
              token: issuedResetToken,
              newPassword: 'AnotherPassword123',
            },
          },
        );
        assert.equal(reuseResetRes.status, 400);
        assert.equal(reuseResetRes.json.error.code, 'INVALID_RESET_TOKEN');

        // Login with reset password succeeds
        const loginAfterReset = await requestJson<ApiSuccessEnvelope<AuthTokensDto>>(
          `${gatewayAuthUrl}/login`,
          { body: { email: customerEmail, password: 'ResetCleanUser789' } },
        );
        assert.equal(loginAfterReset.status, 200);
      },
    );
  } finally {
    // Clean up test accounts (FK ON DELETE CASCADE cleans refresh_tokens, password_reset_tokens, login_attempts)
    for (const email of createdEmails) {
      await authDb.executeMutation('DELETE FROM login_attempts WHERE identifier_hash = ?', [
        sha256Hex(email),
      ]);
      await authDb.executeMutation('DELETE FROM user_credentials WHERE email = ?', [email]);
    }
    await Promise.all([
      closeHttpServer(gatewayServer),
      closeHttpServer(authServer),
      closeHttpServer(rbacServer),
    ]);
    await authDb.close();
  }
});
