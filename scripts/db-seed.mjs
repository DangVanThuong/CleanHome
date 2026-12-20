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

async function main() {
  const targetArg = process.argv[2] || 'all';
  const targets = resolveServiceTargets(targetArg);

  console.log('CleanHome 2.0 — Running Idempotent Database Seeds\n');

  for (const svc of targets) {
    const seedFiles = listServiceSeeds(svc.key);
    if (seedFiles.length === 0) {
      console.log(`[SKIP] ${svc.serviceName} -> no baseline seed scripts configured.`);
      continue;
    }

    const cfg = getServiceConnectionConfig(svc);
    const conn = await mysql.createConnection(cfg);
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

  console.log('\nAll targeted database seeds completed safely.');
}

main().catch((err) => {
  console.error(`[db:seed] ERROR: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
