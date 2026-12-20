import { spawn } from 'node:child_process';
import process from 'node:process';

const isWindows = process.platform === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';

const GROUPS = {
  apps: [
    { label: 'customer:3001', script: 'dev:customer' },
    { label: 'staff:3002', script: 'dev:staff' },
    { label: 'admin:3003', script: 'dev:admin' },
  ],
  backend: [
    { label: 'gateway:4000', script: 'dev:gateway' },
    { label: 'auth:4001', script: 'dev:auth' },
    { label: 'user:4002', script: 'dev:user' },
    { label: 'catalog:4003', script: 'dev:catalog' },
    { label: 'product:4004', script: 'dev:product' },
    { label: 'order:4005', script: 'dev:order' },
    { label: 'staff:4006', script: 'dev:staff-service' },
    { label: 'inventory:4007', script: 'dev:inventory' },
    { label: 'payment:4008', script: 'dev:payment' },
  ],
};

GROUPS.all = [...GROUPS.backend, ...GROUPS.apps];

const targetGroup = process.argv[2];
if (!targetGroup || !Object.hasOwn(GROUPS, targetGroup)) {
  console.error('Usage: node scripts/run-group.mjs <apps|backend|all>');
  process.exit(1);
}

const tasks = GROUPS[targetGroup];
const children = [];
let shuttingDown = false;

function prefixLines(label, stream, target) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      target.write(`[${label}] ${line}\n`);
    }
  });
  stream.on('end', () => {
    if (buffer.length > 0) {
      target.write(`[${label}] ${buffer}\n`);
    }
  });
}

function shutdownAll(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGINT');
    }
  }
  setTimeout(() => process.exit(exitCode), 500);
}

for (const task of tasks) {
  const child = spawn(npmCmd, ['run', task.script], {
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: isWindows,
    env: process.env,
  });
  children.push(child);
  prefixLines(task.label, child.stdout, process.stdout);
  prefixLines(task.label, child.stderr, process.stderr);

  child.on('exit', (code) => {
    if (!shuttingDown && code && code !== 0) {
      console.error(`[${task.label}] exited with code ${code}. Stopping group...`);
      shutdownAll(code);
    }
  });
}

process.on('SIGINT', () => shutdownAll(0));
process.on('SIGTERM', () => shutdownAll(0));
