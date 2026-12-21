import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Newer Node versions define a global `localStorage` that is undefined without
// `--localstorage-file` and hides the jsdom one. Older versions reject the flag.
const execArgv = process.allowedNodeEnvironmentFlags.has('--experimental-webstorage')
  ? ['--no-experimental-webstorage']
  : [];

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // Screen tests with many role queries pass 5 s on a busy machine.
  test: { testTimeout: 15_000, environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'], execArgv },
});
