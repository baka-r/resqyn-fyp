import { defineConfig } from '@playwright/test';
import { loadEnv } from './env';

const env = loadEnv();
const webPort = env['WEB_PORT'] ?? '3000';
const apiPort = env['API_PORT'] ?? '4000';

/**
 * End-to-end tests run against the Docker stack (`pnpm stack:up`). Override the addresses with
 * E2E_BASE_URL / E2E_API_URL. PLAYWRIGHT_CHROMIUM_PATH points at a browser binary when the one
 * Playwright expects is not installed (`npx playwright install chromium` is the usual fix).
 */
export default defineConfig({
  testDir: './tests',
  outputDir: './results',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: env['E2E_BASE_URL'] ?? `http://localhost:${webPort}`,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    launchOptions: env['PLAYWRIGHT_CHROMIUM_PATH']
      ? { executablePath: env['PLAYWRIGHT_CHROMIUM_PATH'] }
      : {},
  },
  metadata: { apiUrl: env['E2E_API_URL'] ?? `http://localhost:${apiPort}/api/v1` },
});
