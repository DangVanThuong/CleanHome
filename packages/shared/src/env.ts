import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

export function isDirectExecution(importMetaUrl: string): boolean {
  if (!process.argv[1]) return false;
  try {
    return path.resolve(fileURLToPath(importMetaUrl)) === path.resolve(process.argv[1]);
  } catch {
    return false;
  }
}

let envLoaded = false;

/**
 * Loads environment variables from the monorepo root `.env` file (if present)
 * and optionally a service-local `.env` file without overriding existing OS variables.
 */
export function loadMonorepoEnv(startDir: string = process.cwd()): void {
  if (envLoaded) return;

  let current = path.resolve(startDir);
  for (let depth = 0; depth < 6; depth += 1) {
    const candidatePkg = path.join(current, 'package.json');
    if (fs.existsSync(candidatePkg)) {
      try {
        const raw = JSON.parse(fs.readFileSync(candidatePkg, 'utf8')) as { workspaces?: unknown };
        if (Array.isArray(raw.workspaces)) {
          const rootEnv = path.join(current, '.env');
          if (fs.existsSync(rootEnv)) {
            dotenv.config({ path: rootEnv });
          }
          break;
        }
      } catch {
        // Ignore malformed intermediate files
      }
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }

  const localEnv = path.resolve(startDir, '.env');
  if (fs.existsSync(localEnv)) {
    dotenv.config({ path: localEnv });
  }

  envLoaded = true;
}

export function readStringEnv(key: string, fallback?: string): string {
  const raw = process.env[key];
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return raw.trim();
  }
  if (fallback !== undefined) {
    return fallback;
  }
  throw new Error(`Missing required environment variable: ${key}`);
}

export function readPortEnv(key: string, fallbackPort: number): number {
  const raw = process.env[key];
  if (!raw || raw.trim().length === 0) {
    return fallbackPort;
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`Invalid TCP port in environment variable ${key}: "${raw}"`);
  }
  return parsed;
}

export function readAllowedOrigins(): string[] {
  return [
    readStringEnv('CUSTOMER_ORIGIN', 'http://localhost:3001'),
    readStringEnv('STAFF_ORIGIN', 'http://localhost:3002'),
    readStringEnv('ADMIN_ORIGIN', 'http://localhost:3003'),
  ];
}
