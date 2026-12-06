import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const SERVER_DIR = path.join(ROOT, 'server');
const CLIENT_DIR = path.join(ROOT, 'client');

const API_PORT = process.env.API_PORT || '5000';
const FRONTEND_PORT = process.env.PORT || '3000';

const children = [];
let shuttingDown = false;

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }
  setTimeout(() => {
    for (const child of children) {
      if (!child.killed) {
        child.kill('SIGKILL');
      }
    }
    process.exit(code);
  }, 500).unref();
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

const backend = spawn(process.execPath, ['server.js'], {
  cwd: SERVER_DIR,
  stdio: 'inherit',
  env: {
    ...process.env,
    PORT: API_PORT,
    CLIENT_URL: process.env.CLIENT_URL || `http://localhost:${FRONTEND_PORT}`,
  },
});
children.push(backend);

const viteBin = path.join(CLIENT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
const frontend = spawn(process.execPath, [viteBin, '--host', '0.0.0.0', '--port', FRONTEND_PORT], {
  cwd: CLIENT_DIR,
  stdio: 'inherit',
  env: {
    ...process.env,
    CLIENT_PORT: FRONTEND_PORT,
    API_PROXY_TARGET: `http://127.0.0.1:${API_PORT}`,
  },
});
children.push(frontend);

backend.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`Backend process exited unexpectedly (code ${code}).`);
    shutdown(code || 1);
  }
});

frontend.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`Frontend process exited unexpectedly (code ${code}).`);
    shutdown(code || 1);
  }
});
