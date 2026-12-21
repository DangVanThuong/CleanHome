import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const rootDir = process.cwd();
const examplePath = path.join(rootDir, '.env.example');
const envPath = path.join(rootDir, '.env');

function parseEnvMap(content) {
  const map = new Map();
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex > 0) {
      map.set(line.slice(0, eqIndex).trim(), line.slice(eqIndex + 1).trim());
    }
  }
  return map;
}

if (!fs.existsSync(examplePath)) {
  console.error('Missing .env.example at repository root.');
  process.exit(1);
}

const exampleMap = parseEnvMap(fs.readFileSync(examplePath, 'utf8'));
const requiredKeys = Array.from(exampleMap.keys());
console.log(`Checked .env.example: ${requiredKeys.length} standardized variables defined.`);

if (!fs.existsSync(envPath)) {
  console.warn(
    'Notice: Local `.env` file does not exist yet. Copy `.env.example` to `.env` or run `npm run db:provision` before starting services.',
  );
  process.exit(0);
}

const localMap = parseEnvMap(fs.readFileSync(envPath, 'utf8'));
const missing = requiredKeys.filter((key) => !localMap.has(key));

if (missing.length > 0) {
  console.error(`Local .env is missing ${missing.length} keys from .env.example:`);
  for (const key of missing) {
    console.error(`  - ${key}`);
  }
  process.exit(1);
}

const secretKeys = ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'INTERNAL_SERVICE_SECRET'];
const invalidSecrets = [];
for (const key of secretKeys) {
  const val = localMap.get(key) ?? '';
  if (val.length < 32 || val.startsWith('replace_with_')) {
    invalidSecrets.push(`${key} must be at least 32 characters and not a placeholder.`);
  }
}

if (
  localMap.get('INTERNAL_SERVICE_SECRET') &&
  localMap.get('INTERNAL_SERVICE_SECRET') === localMap.get('JWT_ACCESS_SECRET')
) {
  invalidSecrets.push('INTERNAL_SERVICE_SECRET must be distinct from JWT_ACCESS_SECRET.');
}

if (invalidSecrets.length > 0) {
  console.error('Security check failed on .env:');
  for (const msg of invalidSecrets) {
    console.error(`  - ${msg}`);
  }
  process.exit(1);
}

console.log('Local .env contains all standardized keys and valid 32+ character secrets.');
