import { spawn } from 'node:child_process';
import path from 'node:path';

const services = [
  { name: 'user-service', portEnv: 'USER_SERVICE_PORT', port: '4001', entry: 'services/user-service/dist/index.js' },
  { name: 'book-service', portEnv: 'BOOK_SERVICE_PORT', port: '4002', entry: 'services/book-service/dist/index.js' },
  { name: 'borrowing-service', portEnv: 'BORROWING_SERVICE_PORT', port: '4003', entry: 'services/borrowing-service/dist/index.js' },
  { name: 'reservation-service', portEnv: 'RESERVATION_SERVICE_PORT', port: '4004', entry: 'services/reservation-service/dist/index.js' },
  { name: 'fine-service', portEnv: 'FINE_SERVICE_PORT', port: '4005', entry: 'services/fine-service/dist/index.js' },
  { name: 'api-gateway', portEnv: 'PORT', port: process.env.PORT || '4000', entry: 'services/api-gateway/dist/index.js' },
];

const sharedEnv = {
  ...process.env,
  USER_SERVICE_PORT: process.env.USER_SERVICE_PORT || '4001',
  BOOK_SERVICE_PORT: process.env.BOOK_SERVICE_PORT || '4002',
  BORROWING_SERVICE_PORT: process.env.BORROWING_SERVICE_PORT || '4003',
  RESERVATION_SERVICE_PORT: process.env.RESERVATION_SERVICE_PORT || '4004',
  FINE_SERVICE_PORT: process.env.FINE_SERVICE_PORT || '4005',
  USER_SERVICE_URL: process.env.USER_SERVICE_URL || 'http://127.0.0.1:4001',
  BOOK_SERVICE_URL: process.env.BOOK_SERVICE_URL || 'http://127.0.0.1:4002',
  BORROWING_SERVICE_URL: process.env.BORROWING_SERVICE_URL || 'http://127.0.0.1:4003',
  RESERVATION_SERVICE_URL: process.env.RESERVATION_SERVICE_URL || 'http://127.0.0.1:4004',
  FINE_SERVICE_URL: process.env.FINE_SERVICE_URL || 'http://127.0.0.1:4005',
};

const children = new Map();
let shuttingDown = false;

function pipeOutput(stream, target, prefix) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (line.length > 0) {
        target.write(`[${prefix}] ${line}\n`);
      }
    }
  });
  stream.on('end', () => {
    if (buffer.length > 0) {
      target.write(`[${prefix}] ${buffer}\n`);
    }
  });
}

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[supervisor] Received ${signal}, stopping all services...`);
  for (const child of children.values()) {
    if (!child.killed) {
      child.kill(signal);
    }
  }
  setTimeout(() => process.exit(0), 5000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

for (const svc of services) {
  const childEnv = {
    ...sharedEnv,
    [svc.portEnv]: sharedEnv[svc.portEnv] || svc.port,
  };

  const child = spawn(
    process.execPath,
    ['--max-old-space-size=80', path.resolve(process.cwd(), svc.entry)],
    {
      env: childEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );

  children.set(svc.name, child);
  pipeOutput(child.stdout, process.stdout, svc.name);
  pipeOutput(child.stderr, process.stderr, svc.name);

  child.on('exit', (code, signal) => {
    children.delete(svc.name);
    console.error(`[supervisor] ${svc.name} exited (code=${code}, signal=${signal})`);
    if (!shuttingDown && code !== 0) {
      shuttingDown = true;
      for (const other of children.values()) {
        if (!other.killed) other.kill('SIGTERM');
      }
      process.exit(code ?? 1);
    }
  });
}
