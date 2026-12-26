import { defineConfig } from '@playwright/test';

if (process.env.RUN_DB_TESTS !== '1' || !process.env.DATABASE_URL) {
  throw new Error('Set RUN_DB_TESTS=1 and DATABASE_URL for a disposable migrated database');
}

const webPort = Number(process.env.E2E_WEB_PORT || 4613);
const apiPort = Number(process.env.E2E_API_PORT || 4614);
const origin = `http://127.0.0.1:${webPort}`;
const backend = `http://127.0.0.1:${apiPort}`;
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 900 } } },
    {
      name: 'mobile',
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ],
  use: { baseURL: origin, channel: process.env.PLAYWRIGHT_CHANNEL },
  webServer: [
    {
      command: 'npm --workspace server start',
      url: `${backend}/ready`,
      env: {
        HOST: '127.0.0.1',
        PORT: String(apiPort),
        CLIENT_URL: origin,
        NODE_ENV: 'test',
        LOG_LEVEL: 'silent',
        JWT_ACCESS_SECRET: 'local-browser-test-secret-at-least-32-characters',
        COOKIE_SECURE: 'false',
        RESEND_API_KEY: '',
      },
    },
    {
      command: `npm --workspace client run preview -- --host 127.0.0.1 --port ${webPort} --strictPort`,
      url: origin,
      env: { VITE_API_PROXY_TARGET: backend },
    },
  ],
});
