import { Buffer } from 'node:buffer';
import { expect, test } from '@playwright/test';

// Minimal valid 1x1 transparent PNG
const VALID_PNG_BYTES = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex',
);

// Minimal valid PDF header/body
const VALID_PDF_BYTES = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n',
  'utf8',
);

test.describe('ShipperWeb PH01-PH02 Verification Suite (Non-Destructive)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      if (!window.localStorage.getItem('hamoola.shipperweb.profileType')) {
        window.localStorage.setItem('hamoola.shipperweb.profileType', 'Commercial');
      }
      if (!window.localStorage.getItem('hamoola.shipperweb.lang')) {
        window.localStorage.setItem('hamoola.shipperweb.lang', 'ar');
      }
      if (!window.localStorage.getItem('hamoola.shipperweb.theme')) {
        window.localStorage.setItem('hamoola.shipperweb.theme', 'light');
      }
    });
  });

  test('verifies attachments + LoadItems concurrency, edit-mode preservation on /loads/new, Rule 09 scroll, Active column headers, shortcuts, and cleanup', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const serverConflictsOrErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));
    page.on('response', (res) => {
      if (res.url().includes('/api/') && res.status() >= 400) {
        serverConflictsOrErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    // 1. Verify Active Loads column headers use Active labels (not Draft # / Readiness)
    await page.goto('/loads/active', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toContainText('حمولاتي المنشورة');
    const thTexts = await page.locator('table thead th').allInnerTexts();
    if (thTexts.length > 0) {
      expect(thTexts).toContain('رقم الحمولة');
      expect(thTexts).toContain('الحالة');
      expect(thTexts).not.toContain('رقم المسودة');
    }

    // 2. Verify Ctrl+K Quick Jump and ? Shortcuts Help modals + Escape close
    await page.goto('/loads/drafts', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toContainText('مسوداتي');
    await page.evaluate(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ن', code: 'KeyK', ctrlKey: true, cancelable: true }),
      );
    });
    const quickJump = page.getByRole('dialog').first();
    await expect(quickJump).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(quickJump).toHaveCount(0);

    await page.evaluate(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: '؟', code: 'Slash', shiftKey: true, cancelable: true }),
      );
    });
    const helpDialog = page.getByRole('dialog').first();
    await expect(helpDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(helpDialog).toHaveCount(0);

    // 3. New Load: Rule 09 validation scrolls & activates alert when publishing incomplete draft
    await page.goto('/loads/new', { waitUntil: 'domcontentloaded' });
    const main = page.locator('main');
    await expect(main.getByRole('button', { name: 'نشر الحمولة' })).toBeEnabled();
    await main.getByRole('button', { name: 'نشر الحمولة' }).click();
    await expect(main.getByRole('alert')).toBeVisible();

    // 4. Fill Cargo + LoadItem + Upload PNG & PDF directly from /loads/new
    await main.getByRole('tab', { name: /البضاعة والوزن/ }).click();
    const cargoCategory = main.getByRole('combobox', { name: 'فئة البضاعة' });
    await expect(cargoCategory).toBeVisible();
    await cargoCategory.click();
    await page.getByRole('option').nth(1).click();
    await main.locator('input[name="estimatedTotalWeightKg"]').fill('2400');

    // Add LoadItem
    await main.getByRole('button', { name: /إضافة صنف/ }).click();
    await main.locator('[data-validation-field="items"] input[type="text"]').first().fill('أثاث منزلي E2E');

    // Attachments now live in their dedicated fifth editor step.
    await main.getByRole('tab', { name: /الصور والوثائق/ }).click();
    await expect(main.getByText('تُحفظ الصور مع الحمولة', { exact: false })).toBeVisible();

    // Upload PNG Cargo Photo from /loads/new -> auto-saves draft AND MUST stay in Edit Mode!
    await page.locator('input[name="cargoPhotoFile"]').setInputFiles({
      name: 'e2e-cargo.png',
      mimeType: 'image/png',
      buffer: VALID_PNG_BYTES,
    });
    await expect(page).toHaveURL(/\/loads\/drafts\/[0-9a-f-]{36}/);
    await expect(main).toContainText('وضع التعديل');
    await expect(main).toContainText('e2e-cargo.png');

    // Upload PDF Supporting Document -> updates rowVersion seamlessly
    await page.locator('input[name="supportingDocumentFile"]').setInputFiles({
      name: 'e2e-waybill.pdf',
      mimeType: 'application/pdf',
      buffer: VALID_PDF_BYTES,
    });
    await expect(main).toContainText('e2e-waybill.pdf');

    // 5. Immediately edit weight & click Save Official -> MUST succeed with ZERO 409 Conflict!
    await main.getByRole('tab', { name: /البضاعة والوزن/ }).click();
    await main.locator('input[name="estimatedTotalWeightKg"]').fill('2750');
    await main.getByRole('button', { name: 'حفظ المسودة' }).click();
    await expect(main).toContainText(/مسودة v[3-9]/);

    // 6. Reload page -> opens Read-Only View Mode with items + both attachments persisted
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(main).toContainText('وضع القراءة');
    await main.getByRole('tab', { name: /الصور والوثائق/ }).click();
    await expect(main).toContainText('e2e-cargo.png');
    await expect(main).toContainText('e2e-waybill.pdf');
    await main.getByRole('tab', { name: /البضاعة والوزن/ }).click();
    await expect(main.locator('input[value="أثاث منزلي E2E"]')).toBeVisible();

    // 7. Mobile 390px Dark/EN overflow check on existing persisted draft via live UI pills
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: /تبديل المظهر|theme/i }).click();
    await page.getByRole('button', { name: /تبديل اللغة|language/i }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(mobileOverflow).toBeLessThanOrEqual(1);

    // Switch back to AR + Light & reset viewport, then clean up synthetic draft via UI delete
    await page.getByRole('button', { name: /تبديل المظهر|theme/i }).click();
    await page.getByRole('button', { name: /تبديل اللغة|language/i }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator('main').getByRole('button', { name: 'حذف', exact: true }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'حذف' }).click();
    await expect(page).toHaveURL(/\/loads\/drafts$/);

    expect(serverConflictsOrErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
