import { defineConfig } from '@playwright/test';

if (!process.env.KHET_LOCAL_DATA || !process.env.KHET_LOCAL_ADMIN_FILE) {
  throw new Error('Run npm run test:e2e:local-auth to isolate the browser tests from personal data.');
}

export default defineConfig({
  testDir: 'e2e-live',
  workers: 1,
  timeout: 90_000,
  use: { baseURL: 'http://127.0.0.1:3162', channel: process.env.PLAYWRIGHT_BROWSER_CHANNEL ?? (process.platform === 'win32' ? 'msedge' : undefined) },
  webServer: process.env.KHET_E2E_PRODUCTION === '1'
    ? { command: 'npm run start -- --hostname 127.0.0.1 --port 3162', url: 'http://127.0.0.1:3162', timeout: 120_000 }
    : { command: 'npm run dev -- --port 3162', url: 'http://127.0.0.1:3162', timeout: 120_000,
      env: { KHET_NEXT_WEBPACK: '1' } },
});
