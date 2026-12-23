import { expect, test } from '@playwright/test';

const STAGE_1_2_ROUTES = [
  { path: '/catalogs/geography', arLabel: 'إدارة الجغرافيا والمواقع' },
  { path: '/catalogs/cargo-specs', arLabel: 'البضائع والوثائق' },
  { path: '/catalogs/vehicles-handling', arLabel: 'الشاحنات والمناولة' },
  { path: '/finance/currencies', arLabel: 'العملات' },
  { path: '/governance/policies', arLabel: 'سياسات السوق' },
  { path: '/governance/settings', arLabel: 'إعدادات النظام' },
] as const;

test.describe('AdminWeb Stage 1-2 Sovereign Console E2E', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('hamoola.adminweb.activeRole', 'SuperAdmin');
      window.localStorage.setItem('hamoola.adminweb.lang', 'ar');
      window.localStorage.setItem('hamoola.adminweb.theme', 'light');
    });
  });

  test('renders all Stage 1-2 routes cleanly with Arabic Rule 11 purity, zero API errors, and Dark/EN parity', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const failedResponses: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));
    page.on('response', (res) => {
      if (res.url().includes('/api/') && res.status() >= 400) {
        failedResponses.push(`${res.status()} ${res.url()}`);
      }
    });

    for (const route of STAGE_1_2_ROUTES) {
      await page.goto(route.path, { waitUntil: 'networkidle' });
      const workspace = page.getByTestId('admin-main-workspace');
      await expect(workspace).toBeVisible();
      await expect(workspace).toContainText(route.arLabel);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(1);
    }

    // Rule 11 purity check on Policies & Sidebar Role switcher in Arabic
    await page.goto('/governance/policies', { waitUntil: 'networkidle' });
    const mainText = await page.locator('main').innerText();
    expect(mainText).not.toContain('(Outbound)');
    expect(mainText).not.toContain('AllProviders');
    expect(mainText).not.toContain('OpenBidding');

    const sidebar = page.locator('aside').first();
    await sidebar.hover({ position: { x: 24, y: 120 } });
    const roleOptions = await page.locator('#admin-role-preview').innerText();
    expect(roleOptions).not.toContain('| SuperAdmin');
    expect(roleOptions).not.toContain('| Admin');
    expect(roleOptions).not.toContain('| FinanceAdmin');

    // Mobile 390px + Dark + English parity via live UI pills & SPA navigation (no full reload)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: /تبديل المظهر|theme/i }).click();
    await page.getByRole('button', { name: /تبديل اللغة|language/i }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    const mobileRoutes = ['System Settings', 'Cargo'] as const;
    for (const quickText of mobileRoutes) {
      await page.evaluate(() => {
        window.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, cancelable: true }),
        );
      });
      const qj = page.getByRole('dialog');
      await expect(qj).toBeVisible();
      await qj.getByRole('button', { name: new RegExp(quickText, 'i') }).first().click();
      await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
      const mobileOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(mobileOverflow).toBeLessThanOrEqual(1);
    }

    expect(failedResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
