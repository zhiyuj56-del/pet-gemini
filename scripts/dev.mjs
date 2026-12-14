import { spawn } from 'child_process';
import path from 'path';

const rootDir = process.cwd();
const tsxCli = path.join(rootDir, 'node_modules', 'tsx', 'dist', 'cli.mjs');
const viteCli = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');

function launch(name, scriptPath, args) {
  const child = spawn(process.execPath, [scriptPath, ...args], {
    stdio: ['ignore', 'inherit', 'inherit'],
    env: process.env,
  });
  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] 进程退出，状态码: ${code}`);
    }
  });
  return child;
}

const server = launch('backend', tsxCli, ['watch', 'server/index.ts']);
const client = launch('frontend', viteCli, ['--port=3000', '--host=0.0.0.0']);

function shutdown() {
  server.kill();
  client.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
