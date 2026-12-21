import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { buildServiceMysqlConfig, resolveServiceTargets } from './db-registry.mjs';

const rootDir = process.cwd();
const envPath = path.join(rootDir, '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

const seedsRoot = path.join(rootDir, 'database', 'seeds');

function getServiceConnectionConfig(svc) {
  return buildServiceMysqlConfig(svc, process.env);
}

function listServiceSeeds(serviceKey) {
  const dir = path.join(seedsRoot, serviceKey);
  if (!fs.existsSync(dir)) {
    return [];
  }
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.mjs'))
    .sort((a, b) => a.localeCompare(b))
    .map((fileName) => ({
      name: fileName,
      fullPath: path.join(dir, fileName),
    }));
}

async function resetServiceDatabase(conn, databaseName) {
  const [tables] = await conn.query('SHOW TABLES');
  const tableNames = tables
    .map((row) => Object.values(row)[0])
    .filter((tableName) => tableName !== 'schema_migrations');

  if (tableNames.length === 0) return;

  await conn.query('SET FOREIGN_KEY_CHECKS = 0');
  try {
    for (const tableName of tableNames) {
      await conn.query(`TRUNCATE TABLE \`${String(tableName).replaceAll('`', '``')}\``);
    }
  } finally {
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
  }

  console.log(`[RESET] ${databaseName} -> cleared ${tableNames.length} business tables`);
}

async function main() {
  const targetArg = process.argv[2] || 'all';
  const reset = process.argv.includes('--reset');
  const targets = resolveServiceTargets(targetArg);

  console.log(`CleanHome 2.0 — Running ${reset ? 'RESET + ' : ''}Database Seeds\n`);

  for (const svc of targets) {
    const seedFiles = listServiceSeeds(svc.key);
    const cfg = getServiceConnectionConfig(svc);
    const conn = reset || seedFiles.length > 0 ? await mysql.createConnection(cfg) : null;

    if (conn && reset) {
      await resetServiceDatabase(conn, cfg.database);
    }

    if (seedFiles.length === 0) {
      console.log(`[SKIP] ${svc.serviceName} -> no baseline seed scripts configured.`);
      if (conn) await conn.end();
      continue;
    }

    try {
      for (const seed of seedFiles) {
        const startedAt = performance.now();
        const mod = await import(pathToFileURL(seed.fullPath).href);
        if (typeof mod.runSeed !== 'function') {
          throw new Error(`Seed file "${seed.fullPath}" must export async function runSeed(conn).`);
        }
        await mod.runSeed(conn);
        const elapsedMs = Math.round(performance.now() - startedAt);
        console.log(
          `[SEEDED] ${svc.serviceName} (${cfg.database}) -> ${seed.name} (${elapsedMs}ms)`,
        );
      }
    } finally {
      await conn.end();
    }
  }

  console.log(`\nAll targeted database seeds completed${reset ? ' after reset' : ''}.`);
}

main().catch((err) => {
  console.error(`[db:seed] ERROR: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
