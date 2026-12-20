import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const rootDir = process.cwd();
const examplePath = path.join(rootDir, '.env.example');
const envPath = path.join(rootDir, '.env');

function parseEnvKeys(content) {
  const keys = [];
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex > 0) {
      keys.push(line.slice(0, eqIndex).trim());
    }
  }
  return keys;
}

if (!fs.existsSync(examplePath)) {
  console.error('Missing .env.example at repository root.');
  process.exit(1);
}

const requiredKeys = parseEnvKeys(fs.readFileSync(examplePath, 'utf8'));
console.log(`Checked .env.example: ${requiredKeys.length} standardized variables defined.`);

if (!fs.existsSync(envPath)) {
  console.warn(
    'Notice: Local `.env` file does not exist yet. Copy `.env.example` to `.env` and set your local secrets before connecting to MySQL.',
  );
  process.exit(0);
}

const localKeys = new Set(parseEnvKeys(fs.readFileSync(envPath, 'utf8')));
const missing = requiredKeys.filter((key) => !localKeys.has(key));

if (missing.length > 0) {
  console.error(`Local .env is missing ${missing.length} keys from .env.example:`);
  for (const key of missing) {
    console.error(`  - ${key}`);
  }
  process.exit(1);
}

console.log('Local .env contains all standardized keys.');
