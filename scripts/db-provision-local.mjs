import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { DATABASE_SERVICES } from './db-registry.mjs';

const rootDir = process.cwd();
const envExamplePath = path.join(rootDir, '.env.example');
const envPath = path.join(rootDir, '.env');

function generateStrongPassword() {
  return `Ch2_${crypto.randomBytes(18).toString('base64url')}`;
}

function ensureLocalEnvFile() {
  if (!fs.existsSync(envPath)) {
    if (!fs.existsSync(envExamplePath)) {
      throw new Error('Missing .env.example at repository root.');
    }
    fs.copyFileSync(envExamplePath, envPath);
    console.log('Created local `.env` from `.env.example` (gitignored).');
  }

  let envContent = fs.readFileSync(envPath, 'utf8');
  let updatedCount = 0;

  for (const svc of DATABASE_SERVICES) {
    const passKey = `${svc.envPrefix}_DB_PASSWORD`;
    const userKey = `${svc.envPrefix}_DB_USER`;
    const nameKey = `${svc.envPrefix}_DB_NAME`;

    const userRegex = new RegExp(`^${userKey}=(.*)$`, 'm');
    if (!userRegex.test(envContent)) {
      envContent += `\n${userKey}=${svc.defaultUser}`;
    } else {
      const currentVal = userRegex.exec(envContent)?.[1]?.trim() ?? '';
      if (!currentVal || currentVal === 'cleanhome_dev') {
        envContent = envContent.replace(userRegex, `${userKey}=${svc.defaultUser}`);
      }
    }

    const nameRegex = new RegExp(`^${nameKey}=(.*)$`, 'm');
    if (!nameRegex.test(envContent)) {
      envContent += `\n${nameKey}=${svc.defaultSchema}`;
    }

    const passRegex = new RegExp(`^${passKey}=(.*)$`, 'm');
    const existingPass = passRegex.exec(envContent)?.[1]?.trim() ?? '';
    if (!existingPass || existingPass.startsWith('replace_with_')) {
      const generated = generateStrongPassword();
      if (passRegex.test(envContent)) {
        envContent = envContent.replace(passRegex, `${passKey}=${generated}`);
      } else {
        envContent += `\n${passKey}=${generated}`;
      }
      updatedCount += 1;
    }
  }

  for (const secretKey of [
    'INTERNAL_SERVICE_SECRET',
    'INTERNAL_SERVICE_TOKEN',
    'JWT_ACCESS_SECRET',
    'JWT_REFRESH_SECRET',
  ]) {
    const keyRegex = new RegExp(`^${secretKey}=(.*)$`, 'm');
    const existingVal = keyRegex.exec(envContent)?.[1]?.trim() ?? '';
    if (!existingVal || existingVal.startsWith('replace_with_')) {
      const secret = crypto.randomBytes(32).toString('hex');
      if (keyRegex.test(envContent)) {
        envContent = envContent.replace(keyRegex, `${secretKey}=${secret}`);
      } else {
        envContent += `\n${secretKey}=${secret}`;
      }
    }
  }

  for (const [defaultKey, defaultVal] of [
    ['BCRYPT_SALT_ROUNDS', '10'],
    ['PASSWORD_RESET_EXPIRES_MINUTES', '15'],
  ]) {
    const keyRegex = new RegExp(`^${defaultKey}=(.*)$`, 'm');
    if (!keyRegex.test(envContent)) {
      envContent += `\n${defaultKey}=${defaultVal}`;
    }
  }

  fs.writeFileSync(envPath, envContent, 'utf8');
  if (updatedCount > 0) {
    console.log(
      `Generated ${updatedCount} unique least-privilege service DB password(s) in local \`.env\`.`,
    );
  }
}

function assertSafeIdentifier(identifier, label) {
  if (!/^[a-zA-Z0-9_]{1,64}$/.test(identifier)) {
    throw new Error(`Unsafe SQL identifier for ${label}: "${identifier}"`);
  }
}

function escapeSqlLiteral(value) {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function buildProvisionSql(envVars) {
  const statements = [];
  for (const svc of DATABASE_SERVICES) {
    const schema = (envVars[`${svc.envPrefix}_DB_NAME`] || svc.defaultSchema).trim();
    const user = (envVars[`${svc.envPrefix}_DB_USER`] || svc.defaultUser).trim();
    const password = (envVars[`${svc.envPrefix}_DB_PASSWORD`] || '').trim();

    assertSafeIdentifier(schema, `${svc.envPrefix}_DB_NAME`);
    assertSafeIdentifier(user, `${svc.envPrefix}_DB_USER`);
    if (!password || password.startsWith('replace_with_')) {
      throw new Error(`Missing password for ${svc.envPrefix}_DB_PASSWORD in .env`);
    }

    const escapedPass = escapeSqlLiteral(password);
    statements.push(
      `CREATE DATABASE IF NOT EXISTS \`${schema}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;`,
    );

    for (const host of ['localhost', '127.0.0.1']) {
      statements.push(
        `CREATE USER IF NOT EXISTS '${user}'@'${host}' IDENTIFIED BY '${escapedPass}';`,
      );
      statements.push(`ALTER USER '${user}'@'${host}' IDENTIFIED BY '${escapedPass}';`);
      statements.push(
        `GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, DROP, REFERENCES, LOCK TABLES ON \`${schema}\`.* TO '${user}'@'${host}';`,
      );
    }
  }
  statements.push('FLUSH PRIVILEGES;');
  return statements;
}

async function runProvision() {
  ensureLocalEnvFile();
  const parsedEnv = dotenv.parse(fs.readFileSync(envPath, 'utf8'));
  const statements = buildProvisionSql(parsedEnv);

  const loginPath = (
    process.env.MYSQL_ADMIN_LOGIN_PATH ||
    parsedEnv.MYSQL_ADMIN_LOGIN_PATH ||
    'cleanhome-v2'
  ).trim();
  const rootPassword = (
    process.env.MYSQL_ROOT_PASSWORD ||
    parsedEnv.MYSQL_ROOT_PASSWORD ||
    ''
  ).trim();

  if (rootPassword && !rootPassword.startsWith('replace_with_')) {
    const host = (parsedEnv.DB_HOST || '127.0.0.1').trim();
    const port = Number(parsedEnv.DB_PORT || 3306);
    const isLoopback = ['127.0.0.1', 'localhost', '::1'].includes(host.toLowerCase());
    const conn = await mysql.createConnection({
      host,
      port,
      user: 'root',
      password: rootPassword,
      allowPublicKeyRetrieval: isLoopback,
    });
    try {
      for (const sql of statements) {
        await conn.query(sql);
      }
    } finally {
      await conn.end();
    }
    console.log(
      'Provisioned 8 isolated MySQL 8.0 schemas and 8 dedicated service accounts via TCP admin connection.',
    );
    return;
  }

  const probe = spawnSync('mysql', [`--login-path=${loginPath}`, '-e', 'SELECT 1;'], {
    encoding: 'utf8',
  });

  if (probe.status !== 0) {
    throw new Error(
      `Cannot connect to MySQL 8.0 as admin. Configure MYSQL_ADMIN_LOGIN_PATH (checked "${loginPath}") via mysql_config_editor or set MYSQL_ROOT_PASSWORD in local .env.`,
    );
  }

  const result = spawnSync('mysql', [`--login-path=${loginPath}`], {
    input: statements.join('\n') + '\n',
    encoding: 'utf8',
  });

  if (result.status !== 0) {
    throw new Error(`MySQL provisioning failed: ${result.stderr || 'Unknown CLI error'}`);
  }

  console.log(
    `Provisioned 8 isolated MySQL 8.0 schemas and 8 least-privilege service users via login-path [${loginPath}].`,
  );
}

runProvision().catch((err) => {
  console.error(`[db:provision] ERROR: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
