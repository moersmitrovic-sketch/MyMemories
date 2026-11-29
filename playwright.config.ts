import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against the production build served under the GitHub Pages sub path.
 * Browsers: `npx playwright install chromium` (once). Set E2E_WEBKIT=1 to additionally run
 * WebKit (closest to Safari on the iPhone; `npx playwright install webkit`).
 */
const PORT = 4174;
const BASE = '/MyMemories/';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}${BASE}`,
    trace: 'off',
    locale: 'de-DE',
    acceptDownloads: true,
  },
  projects: [
    { name: 'iphone-chromium', use: { ...devices['iPhone 15 Pro'], browserName: 'chromium' } },
    ...(process.env.E2E_WEBKIT ? [{ name: 'iphone-webkit', use: { ...devices['iPhone 15 Pro'] } }] : []),
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    env: { BASE_PATH: BASE },
    url: `http://localhost:${PORT}${BASE}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
