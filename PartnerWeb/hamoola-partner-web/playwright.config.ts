import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright E2E Configuration for Hamoola OfficeWeb
 * Integrates live ASP.NET Core Backend and Vite Frontend
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 90 * 1000,
  expect: {
    timeout: 15 * 1000,
  },
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:3001',
    trace: 'on-first-retry',
    video: 'retain-on-failure',
    screenshot: 'only-on-failure',
    viewport: { width: 1280, height: 720 },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'dotnet run --no-build --project ../../Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj --launch-profile http',
      url: 'http://localhost:5223/api/administration/status/health',
      reuseExistingServer: true,
      timeout: 120 * 1000,
      env: {
        ASPNETCORE_ENVIRONMENT: 'Development',
        HAMOOLA_DEV_SUPERADMIN_PASS: 'Hamoola@DevAdmin2026!',
      },
    },
    {
      command: 'npm run dev',
      url: 'http://localhost:3001',
      reuseExistingServer: true,
      timeout: 60 * 1000,
    },
  ],
});
