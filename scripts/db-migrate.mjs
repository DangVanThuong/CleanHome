import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import crypto from 'node:crypto';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { buildServiceMysqlConfig, resolveServiceTargets } from './db-registry.mjs';

const rootDir = process.cwd();
const envPath = path.join(rootDir, '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

const migrationsRoot = path.join(rootDir, 'database', 'migrations');

function getServiceConnectionConfig(svc) {
  return {
    ...buildServiceMysqlConfig(svc, process.env),
    multipleStatements: false,
  };
}

function sha256(content) {
  return crypto.createHash('sha256').update(content.replace(/\r\n/g, '\n'), 'utf8').digest('hex');
}

function splitSqlStatements(sqlText) {
  const withoutLineComments = sqlText
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');

  return withoutLineComments
    .split(';')
    .map((stmt) => stmt.trim())
    .filter((stmt) => stmt.length > 0);
}

function listServiceMigrations(serviceKey) {
  const dir = path.join(migrationsRoot, serviceKey);
  if (!fs.existsSync(dir)) {
    return [];
  }
  const files = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.up.sql'))
    .sort((a, b) => a.localeCompare(b));

  return files.map((upFile) => {
    const baseName = upFile.slice(0, -'.up.sql'.length);
    const upPath = path.join(dir, upFile);
    const downPath = path.join(dir, `${baseName}.down.sql`);
    const upSql = fs.readFileSync(upPath, 'utf8');
    return {
      name: baseName,
      upPath,
      downPath: fs.existsSync(downPath) ? downPath : null,
      upSql,
      checksum: sha256(upSql),
    };
  });
}

async function ensureMigrationsTable(conn) {
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      migration_name VARCHAR(180) NOT NULL,
      checksum_sha256 CHAR(64) NOT NULL,
      execution_ms INT UNSIGNED NOT NULL DEFAULT 0,
      applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id),
      CONSTRAINT uq_schema_migrations_name UNIQUE (migration_name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `);
}

async function withMigrationLock(conn, schemaName, callback) {
  const lockName = `ch2_migrate_${schemaName}`;
  const [rows] = await conn.execute('SELECT GET_LOCK(?, 10) AS acquired', [lockName]);
  const acquired = Array.isArray(rows) && rows[0] && Number(rows[0].acquired) === 1;
  if (!acquired) {
    throw new Error(`Could not acquire migration lock "${lockName}" within 10s.`);
  }
  try {
    return await callback();
  } finally {
    await conn.execute('SELECT RELEASE_LOCK(?)', [lockName]).catch(() => undefined);
  }
}

async function getAppliedMap(conn) {
  await ensureMigrationsTable(conn);
  const [rows] = await conn.execute(
    'SELECT migration_name, checksum_sha256, execution_ms, applied_at FROM schema_migrations ORDER BY id ASC',
  );
  const map = new Map();
  for (const row of rows) {
    map.set(row.migration_name, row);
  }
  return map;
}

async function runStatus(targets) {
  console.log('CleanHome 2.0 — Database Migration Status\n');
  for (const svc of targets) {
    const cfg = getServiceConnectionConfig(svc);
    const migrations = listServiceMigrations(svc.key);
    const conn = await mysql.createConnection(cfg);
    try {
      const applied = await getAppliedMap(conn);
      console.log(
        `[${svc.serviceName}] schema=${cfg.database} | user=${cfg.user} | migrations=${applied.size}/${migrations.length} applied`,
      );
      for (const mig of migrations) {
        const record = applied.get(mig.name);
        if (!record) {
          console.log(`   - [PENDING] ${mig.name}`);
        } else {
          const checksumMatch =
            record.checksum_sha256 === mig.checksum ? 'checksum:OK' : 'checksum:MISMATCH!';
          console.log(
            `   - [APPLIED] ${mig.name} (${record.execution_ms}ms, ${new Date(record.applied_at).toISOString()}, ${checksumMatch})`,
          );
        }
      }
    } finally {
      await conn.end();
    }
  }
}

async function runMigrateUp(targets) {
  let totalApplied = 0;
  for (const svc of targets) {
    const cfg = getServiceConnectionConfig(svc);
    const migrations = listServiceMigrations(svc.key);
    const conn = await mysql.createConnection(cfg);
    try {
      await withMigrationLock(conn, cfg.database, async () => {
        const applied = await getAppliedMap(conn);
        for (const mig of migrations) {
          const existing = applied.get(mig.name);
          if (existing) {
            if (existing.checksum_sha256 !== mig.checksum) {
              throw new Error(
                `Checksum mismatch on already-applied migration "${svc.key}/${mig.name}" in schema "${cfg.database}". Never mutate applied migrations; create a new incremental migration instead.`,
              );
            }
            console.log(
              `[SKIP] ${svc.serviceName} (${cfg.database}) -> ${mig.name} (already applied)`,
            );
            continue;
          }

          const statements = splitSqlStatements(mig.upSql);
          const startedAt = performance.now();
          for (const stmt of statements) {
            await conn.query(stmt);
          }
          const elapsedMs = Math.round(performance.now() - startedAt);
          await conn.execute(
            'INSERT INTO schema_migrations (migration_name, checksum_sha256, execution_ms) VALUES (?, ?, ?)',
            [mig.name, mig.checksum, elapsedMs],
          );
          totalApplied += 1;
          console.log(
            `[DONE] ${svc.serviceName} (${cfg.database}) -> ${mig.name} (${statements.length} DDL statements, ${elapsedMs}ms)`,
          );
        }
      });
    } finally {
      await conn.end();
    }
  }
  console.log(`\nMigration summary: ${totalApplied} newly applied migration(s).`);
}

async function runRollbackLast(targets) {
  if (targets.length !== 1) {
    throw new Error(
      'Rollback requires specifying a single service explicitly (e.g. "node scripts/db-migrate.mjs rollback inventory").',
    );
  }
  const svc = targets[0];
  const cfg = getServiceConnectionConfig(svc);
  const migrations = listServiceMigrations(svc.key);
  const conn = await mysql.createConnection(cfg);
  try {
    await withMigrationLock(conn, cfg.database, async () => {
      await ensureMigrationsTable(conn);
      const [rows] = await conn.execute(
        'SELECT migration_name FROM schema_migrations ORDER BY id DESC LIMIT 1',
      );
      if (!Array.isArray(rows) || rows.length === 0) {
        console.log(
          `[SKIP] ${svc.serviceName} (${cfg.database}) has no applied migrations to roll back.`,
        );
        return;
      }
      const lastMigrationName = rows[0].migration_name;
      const mig = migrations.find((item) => item.name === lastMigrationName);
      if (!mig || !mig.downPath) {
        throw new Error(
          `Cannot roll back "${svc.key}/${lastMigrationName}": corresponding .down.sql file not found.`,
        );
      }
      const downSql = fs.readFileSync(mig.downPath, 'utf8');
      const statements = splitSqlStatements(downSql);
      for (const stmt of statements) {
        await conn.query(stmt);
      }
      await conn.execute('DELETE FROM schema_migrations WHERE migration_name = ?', [
        lastMigrationName,
      ]);
      console.log(
        `[ROLLBACK] ${svc.serviceName} (${cfg.database}) -> reverted ${lastMigrationName} (${statements.length} statements).`,
      );
    });
  } finally {
    await conn.end();
  }
}

async function main() {
  const action = process.argv[2] || 'status';
  const targetArg = process.argv[3] || 'all';
  const targets = resolveServiceTargets(targetArg);

  if (action === 'status') {
    await runStatus(targets);
  } else if (action === 'up') {
    await runMigrateUp(targets);
  } else if (action === 'rollback') {
    await runRollbackLast(targets);
  } else {
    throw new Error(`Unknown action "${action}". Valid actions: status, up, rollback.`);
  }
}

main().catch((err) => {
  console.error(`[db:migrate] ERROR: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
