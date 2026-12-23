import { expect, test } from '@playwright/test';

test.describe('AdminWeb Keyboard Shortcuts & LIFO Escape (Rule 13)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('hamoola.adminweb.activeRole', 'SuperAdmin');
      window.localStorage.setItem('hamoola.adminweb.lang', 'ar');
      window.localStorage.setItem('hamoola.adminweb.theme', 'light');
    });
  });

  test('supports / search focus, ? contextual shortcuts, input guard, Quick Jump Arrow/Enter, and LIFO Escape', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/catalogs/geography', { waitUntil: 'domcontentloaded' });
    const searchInput = page.locator('#geo-search-input');
    await expect(searchInput).toBeVisible();

    // `/` outside inputs focuses primary table search box
    await page.locator('main').click({ position: { x: 10, y: 10 } });
    await page.keyboard.press('/');
    await expect(searchInput).toBeFocused();

    // Input focus guard: pressing `?` inside focused input must NOT open shortcuts modal
    await page.keyboard.type('?');
    await expect(page.getByRole('dialog', { name: 'اختصارات لوحة المفاتيح' })).toHaveCount(0);
    await searchInput.fill('');

    // Pressing `?` outside inputs opens contextual shortcuts modal
    await searchInput.blur();
    await page.locator('main').click({ position: { x: 10, y: 10 } });
    await page.evaluate(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: '؟',
          code: 'Slash',
          shiftKey: true,
          cancelable: true,
        }),
      );
    });
    const helpDialog = page.getByRole('dialog', { name: 'اختصارات لوحة المفاتيح' });
    await expect(helpDialog).toBeVisible();
    await expect(helpDialog).toContainText('التركيز على حقل البحث');
    await page.keyboard.press('Escape');
    await expect(helpDialog).toHaveCount(0);

    // Nested LIFO Escape: open Add Country modal, then open Quick Jump via Arabic Ctrl+K over it
    await page.getByRole('button', { name: /إضافة دولة/ }).click();
    const addCountryModal = page.getByRole('dialog', { name: /إضافة دولة/ });
    await expect(addCountryModal).toBeVisible();

    await page.evaluate(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'ن',
          code: 'KeyK',
          ctrlKey: true,
          cancelable: true,
        }),
      );
    });
    const quickJump = page.getByRole('dialog', { name: 'الانتقال السريع' });
    await expect(quickJump).toBeVisible();

    // First Escape closes Quick Jump ONLY; Add Country modal stays open
    await page.keyboard.press('Escape');
    await expect(quickJump).toHaveCount(0);
    await expect(addCountryModal).toBeVisible();

    // Second Escape closes Add Country modal
    await page.keyboard.press('Escape');
    await expect(addCountryModal).toHaveCount(0);

    // Quick Jump ArrowDown + Enter navigation works end-to-end
    await page.evaluate(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'ن',
          code: 'KeyK',
          ctrlKey: true,
          cancelable: true,
        }),
      );
    });
    await expect(quickJump).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(quickJump).toHaveCount(0);

    expect(errors).toEqual([]);
  });
});
