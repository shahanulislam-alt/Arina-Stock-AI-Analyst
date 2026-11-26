import { spawn } from 'node:child_process';
import process from 'node:process';

/**
 * Universal Server Entry Point
 *
 * Supports both:
 * 1. Direct Node execution in production deployment ("start": "node server.ts")
 *    Spawns tsx loader so ESM seamlessly resolves TypeScript modules and typings.
 * 2. Development server execution ("dev": "tsx server.ts")
 *    Directly boots application when tsx is already registered.
 */
const isTsxLoaded =
  process.execArgv.some((arg) => arg.includes('tsx')) ||
  process.env.TSX_LOADED === '1';

if (!isTsxLoaded) {
  const child = spawn(process.execPath, ['--import', 'tsx', ...process.argv.slice(1)], {
    stdio: 'inherit',
    env: { ...process.env, TSX_LOADED: '1' },
  });

  child.on('exit', (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
    } else {
      process.exit(code ?? 0);
    }
  });

  process.on('SIGINT', () => child.kill('SIGINT'));
  process.on('SIGTERM', () => child.kill('SIGTERM'));
} else {
  const { startServer } = await import('./src/server/nodeServer.js');
  await startServer();
}
