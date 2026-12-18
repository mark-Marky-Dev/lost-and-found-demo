require('dotenv').config({ quiet: true });
const { defineConfig, devices } = require('@playwright/test');

const port = process.env.E2E_PORT || process.env.PORT || '4173';

module.exports = defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'on-first-retry'
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node server/db/setup-cli.js --reset && node server/server.js',
    url: `http://127.0.0.1:${port}/api/health`,
    env: {
      ...process.env,
      PORT: port,
      NODE_ENV: process.env.NODE_ENV || 'test',
      AUTO_SETUP: process.env.AUTO_SETUP || 'true'
    },
    reuseExistingServer: !process.env.CI,
    timeout: 30000
  }
});
