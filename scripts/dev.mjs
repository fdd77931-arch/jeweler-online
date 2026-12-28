import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
process.chdir(root);

if (!existsSync('dist/index.html')) {
  console.error('dist/index.html is missing. Run `npm run build` first.');
  process.exit(1);
}

const children = [];
function start(script, args) {
  const child = spawn(process.execPath, [script, ...args], { stdio: 'inherit' });
  children.push(child);
  child.on('exit', (code) => {
    if (code && code !== 0) {
      shutdown(code);
    }
  });
}

let stopping = false;
function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM');
  }
  setTimeout(() => process.exit(code), 250);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

// Vite serves the UI with HMR on :5173 and proxies /api (including WebSockets)
// to the local Worker on :8787.
start('node_modules/wrangler/bin/wrangler.js', ['dev', '--port', '8787', '--live-reload', 'false']);
start('node_modules/vite/bin/vite.js', ['--host', '0.0.0.0']);
