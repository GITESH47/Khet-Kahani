import { randomBytes } from 'node:crypto';
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:3161', channel: process.env.PLAYWRIGHT_BROWSER_CHANNEL },
  webServer: {
    command: 'npm run start -- --hostname 127.0.0.1 --port 3161',
    url: 'http://127.0.0.1:3161',
    env: { CAPTCHA_SECRET: randomBytes(32).toString('hex') },
  },
});
