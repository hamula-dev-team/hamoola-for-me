import { expect, test } from '@playwright/test';

test.describe('PH03 AdminWeb & ShipperWeb Marketplace Integration', () => {
  test('verifies /operations/loads-marketplace and /loads/active/:loadId with zero 404/console errors and responsive AR/EN parity', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const failedResponses: string[] = [];
    const observedMarketplaceCalls: Record<string, number> = {};
    let overviewHasRevisions = false;

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));
    page.on('response', async (res) => {
      const url = res.url();
      if (url.includes('/api/')) {
        if (res.status() >= 400) {
          failedResponses.push(`${res.status()} ${url}`);
        }
        if (url.includes('/api/v1/admin/operations/loads-marketplace/loads')) {
          observedMarketplaceCalls.adminLoads = res.status();
        } else if (url.includes('/api/v1/admin/operations/loads-marketplace/reversals')) {
          observedMarketplaceCalls.adminReversals = res.status();
        } else if (url.includes('/api/v1/admin/operations/loads-marketplace/disputes')) {
          observedMarketplaceCalls.adminDisputes = res.status();
        } else if (url.endsWith('/marketplace-overview')) {
          observedMarketplaceCalls.shipperOverview = res.status();
          try {
            const payload = (await res.json()) as {
              data?: { bids?: Array<Record<string, unknown>> };
            };
            const bids = payload?.data?.bids ?? [];
            overviewHasRevisions = bids.some(
              (b) => 'revisions' in b || 'revisionHistory' in b,
            );
          } catch {
            // ignore non-json
          }
        }
      }
    });

    // 1. Verify AdminWeb /operations/loads-marketplace
    await page.addInitScript(() => {
      window.localStorage.setItem('hamoola.adminweb.activeRole', 'SuperAdmin');
      window.localStorage.setItem('hamoola.adminweb.lang', 'ar');
      window.localStorage.setItem('hamoola.adminweb.theme', 'light');
      window.localStorage.setItem('hamoola.shipperweb.profileType', 'Commercial');
      window.localStorage.setItem('hamoola.shipperweb.lang', 'ar');
      window.localStorage.setItem('hamoola.shipperweb.theme', 'light');
    });

    await page.goto('http://localhost:5173/operations/loads-marketplace', {
      waitUntil: 'networkidle',
    });
    const adminWorkspace = page.getByTestId('admin-main-workspace');
    await expect(adminWorkspace).toBeVisible();
    await expect(adminWorkspace).toContainText('HML-26-001024');
    expect(observedMarketplaceCalls.adminLoads).toBe(200);
    expect(observedMarketplaceCalls.adminReversals).toBe(200);
    expect(observedMarketplaceCalls.adminDisputes).toBe(200);

    // 2. Verify ShipperWeb /loads/active -> click into /loads/active/:loadId
    await page.goto('http://localhost:5174/loads/active', {
      waitUntil: 'networkidle',
    });
    const shipperMain = page.locator('main');
    await expect(shipperMain).toContainText('HML-26-001024');

    const targetRow = shipperMain.locator('tr', { hasText: 'HML-26-001024' });
    await targetRow.getByRole('link', { name: /متابعة العروض/ }).click();

    await expect(page).toHaveURL(/\/loads\/active\/[0-9a-f-]{36}$/);
    await expect(shipperMain).toContainText('HML-26-001024');
    await expect(shipperMain).toContainText('دورة الطرح');
    await expect(shipperMain).toContainText('عروض الناقلين المقدّمة');
    expect(observedMarketplaceCalls.shipperOverview).toBe(200);
    expect(overviewHasRevisions).toBe(false);

    // 3. Mobile 390px Dark/EN responsiveness check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: /تبديل المظهر|theme/i }).click();
    await page.getByRole('button', { name: /تبديل اللغة|language/i }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(shipperMain).toContainText('Publishing Cycle');
    await expect(shipperMain).toContainText('Submitted Carrier Bids');
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(mobileOverflow).toBeLessThanOrEqual(1);

    expect(failedResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
