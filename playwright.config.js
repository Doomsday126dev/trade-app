const { defineConfig, devices } = require('@playwright/test');

const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:4174';
const useLocalServer = !process.env.PLAYWRIGHT_BASE_URL;

module.exports = defineConfig({
  testDir: './tests',
  // Node owns .test.cjs, including suites that require a running Firebase
  // emulator at import time. Listing Playwright cases must never start them.
  testIgnore: '**/*.test.cjs',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  reporter: process.env.PRODUCT_CI_EVIDENCE === '1'
    ? [['list'], ['json', { outputFile: 'product-ci-artifacts/browser-results.json' }]]
    : [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  webServer: useLocalServer ? {
    command: 'python3 -m http.server 4174 --bind 127.0.0.1',
    cwd: __dirname,
    url: 'http://localhost:4174',
    reuseExistingServer: !process.env.CI,
    timeout: 10_000
  } : undefined,
  projects: [
    // Supported full Chromium/new-headless: candidate mitigation for the observed
    // headless-shell context crashes, not an established root-cause fix.
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: 'chromium', viewport: { width: 1440, height: 900 } } },
    {
      name: 'mobile',
      use: {
        ...devices['Pixel 5'],
        browserName: 'chromium'
      }
    }
  ]
});
