import { defineConfig, devices } from '@playwright/test'

/** Dashboard UI-only checks: starts Vite without the Backend webServer. */
export default defineConfig({
  testDir: './e2e',
  testMatch: 'dashboard.spec.ts',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:3002',
    viewport: { width: 1280, height: 900 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium-ui-only', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 3002 --strictPort',
    url: 'http://127.0.0.1:3002',
    reuseExistingServer: false,
    timeout: 60_000,
  },
})
