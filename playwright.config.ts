import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env['E2E_PORT'] ?? 4173);
const OTHER_BROWSERS = 'other-browsers.spec.ts';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  reporter: 'list',
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure' },
  projects: [
    {
      name: 'desktop',
      testIgnore: OTHER_BROWSERS,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    { name: 'phone', testIgnore: OTHER_BROWSERS, use: { ...devices['Pixel 7'] } },
    { name: 'firefox', testMatch: OTHER_BROWSERS, use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', testMatch: OTHER_BROWSERS, use: { ...devices['Desktop Safari'] } },
    { name: 'webkit-phone', testMatch: OTHER_BROWSERS, use: { ...devices['iPhone 15'] } },
  ],
  webServer: {
    command: `pnpm wrangler dev --port ${port} --inspector-port 0 --show-interactive-dev-session false`,
    env: { WRANGLER_SEND_METRICS: 'false' },
    port,
    reuseExistingServer: false,
  },
});
