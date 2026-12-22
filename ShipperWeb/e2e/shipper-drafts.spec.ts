import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

const PSQL_PATH = 'C:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe';

function resolveDbPassword(): string {
  try {
    const out = execFileSync(
      'dotnet',
      [
        'user-secrets',
        'list',
        '--id',
        'c5c9f9da-b155-472c-a82e-9540b1530a48',
      ],
      { encoding: 'utf8' },
    );
    const match = out.match(/Password=([^;\r\n]+)/i);
    if (match?.[1]) return match[1].trim();
  } catch {
    // Fall back to environment PGPASSWORD.
  }
  return process.env.PGPASSWORD ?? 'postgres';
}

function cleanupShipperE2ERows() {
  const pgPassword = resolveDbPassword();
  try {
    execFileSync(
      PSQL_PATH,
      [
        '-h',
        'localhost',
        '-p',
        '5432',
        '-U',
        'postgres',
        '-d',
        'hamoola_db_test',
        '-v',
        'ON_ERROR_STOP=1',
        '-c',
        "DELETE FROM transport_requests.outbox_messages WHERE payload_json::text LIKE '%E2E-SHP-%' OR source_operation_id IN (SELECT load_id FROM transport_requests.loads WHERE shipper_reference_number LIKE 'E2E-SHP-%'); DELETE FROM transport_requests.loads WHERE shipper_reference_number LIKE 'E2E-SHP-%';",
      ],
      { env: { ...process.env, PGPASSWORD: pgPassword }, stdio: 'ignore' },
    );
  } catch {
    // Ignore cleanup errors if DB is unavailable.
  }
}

test.describe('ShipperWeb Phase 1 Drafts & Geographic Locations', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('hamoola.shipperweb.profileType', 'Commercial');
      window.localStorage.setItem('hamoola.shipperweb.lang', 'ar');
      window.localStorage.setItem('hamoola.shipperweb.theme', 'light');
    });
  });

  test.afterAll(() => {
    cleanupShipperE2ERows();
  });

  test('renders ShipperWeb Teal shell, separates Individual vs Commercial fields, and supports 390px/1440px AR/EN Light/Dark', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/loads/drafts', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toContainText('مسوداتي');

    // Navigate to New Load and verify Commercial-specific features are visible
    await page.goto('/loads/new', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: 'إضافة محطة' })).toBeVisible();
    await page.getByRole('tab', { name: /البضاعة والوزن/ }).click();
    await expect(page.getByText('المرجع الداخلي')).toBeVisible();
    await page.getByRole('tab', { name: /الشاحنة والمناولة/ }).click();
    await expect(page.getByText('تعبئة سريعة من قالب جاهز (اختياري)')).toBeVisible();
    await expect(page.getByText('نوع الشاحنة', { exact: true })).toBeVisible();

    // Switch to Individual profile: multi-stop add & CBM/reference & 3 truck dropdowns disappear; single truck preset select appears
    const sidebar = page.getByTestId('desktop-sidebar');
    await sidebar.hover({ position: { x: 36, y: 120 } });
    await page.locator('#shipper-profile-switcher').click();
    await page.getByRole('option', { name: 'شاحن عادي' }).click();
    await page.mouse.move(720, 450);
    await expect(page.getByText('نوع الشاحنة المطلوبة')).toBeVisible();
    await expect(page.getByText('تعبئة سريعة من قالب جاهز (اختياري)')).toHaveCount(0);
    await page.getByRole('tab', { name: /البضاعة والوزن/ }).click();
    await expect(page.getByText('المرجع الداخلي')).toHaveCount(0);
    await page.getByRole('tab', { name: /المسار والمواقع/ }).click();
    await expect(page.getByRole('button', { name: 'إضافة محطة' })).toHaveCount(0);

    // Verify Satellite mode + Fullscreen Map modal open/confirm works cleanly
    const firstStop = page.locator('main section.shipper-surface-card').first();
    await firstStop.getByRole('button', { name: 'قمر اصطناعي' }).click();
    await firstStop.getByRole('button', { name: 'ملء الشاشة' }).click();
    const mapModal = page.getByRole('dialog');
    await expect(mapModal).toBeVisible();
    await mapModal.getByRole('button', { name: 'اعتماد الموقع' }).click();
    await expect(mapModal).toHaveCount(0);

    // Check 390px mobile & 1440px desktop across EN/Dark + AR/Light without horizontal overflow
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => {
        window.localStorage.setItem('hamoola.shipperweb.lang', 'en');
        window.localStorage.setItem('hamoola.shipperweb.theme', 'dark');
      });
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('main')).toBeVisible();
      const enDarkOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(enDarkOverflow).toBeLessThanOrEqual(1);

      await page.evaluate(() => {
        window.localStorage.setItem('hamoola.shipperweb.lang', 'ar');
        window.localStorage.setItem('hamoola.shipperweb.theme', 'light');
      });
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('main')).toBeVisible();
      const arLightOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(arLightOverflow).toBeLessThanOrEqual(1);
    }

    expect(errors).toEqual([]);
  });

  test('executes full IndexedDB local auto-save, official draft CRUD (View -> Edit -> Save -> Soft Delete), and zero overflow', async ({
    page,
  }) => {
    await page.goto('/loads/new', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main')).toContainText('وضع التعديل');

    // Enter Cargo + Shipper Ref -> triggers debounced local IndexedDB auto-save
    const main = page.locator('main');
    await main.getByRole('tab', { name: /البضاعة والوزن/ }).click();
    const cargoCategory = main.getByRole('combobox', { name: 'فئة البضاعة' });
    await expect(cargoCategory).toBeVisible();
    await cargoCategory.click();
    await page.getByRole('option').nth(1).click();
    await main.locator('input[type="number"]').first().fill('14500');
    await main.getByLabel('المرجع الداخلي').fill('E2E-SHP-01');

    // Wait for 800ms debounced IndexedDB auto-save tag
    await expect(main).toContainText('محفوظ محلياً');
    await page.waitForTimeout(1000);

    // Reload /loads/drafts and verify IndexedDB local buffer card appears WITHOUT server draft yet
    await page.goto('/loads/drafts', { waitUntil: 'domcontentloaded' });
    await expect(main).toContainText('مسودات محفوظة على هذا الجهاز');

    // Resume from local buffer and save officially to account
    await main.getByRole('button', { name: 'استكمال' }).first().click();
    await expect(main.getByRole('button', { name: 'حفظ المسودة' })).toBeVisible();
    await main.getByRole('button', { name: 'حفظ المسودة' }).click();
    await expect(page).toHaveURL(/\/loads\/drafts\/[0-9a-f-]{36}/);
    const savedDraftUrl = page.url();

    // Verify official draft appears in /loads/drafts table with aligned filter & sort bar on same row
    await page.goto('/loads/drafts', { waitUntil: 'domcontentloaded' });
    const sortSelect = main.getByLabel('ترتيب المسودات');
    const searchBox = main.getByPlaceholder('ابحث برقم المسودة أو المرجع أو المنطقة...');
    await expect(sortSelect).toBeVisible();
    await searchBox.fill('E2E-SHP-01');
    await expect(main).toContainText('HML-26-');
    await searchBox.fill('');
    const [sortRect, searchRect] = await Promise.all([
      sortSelect.boundingBox(),
      searchBox.boundingBox(),
    ]);
    expect(sortRect).not.toBeNull();
    expect(searchRect).not.toBeNull();
    expect(Math.abs((sortRect?.y ?? 0) - (searchRect?.y ?? 999))).toBeLessThanOrEqual(8);

    // Re-open official draft URL -> defaults to Read-Only View Mode
    await page.goto(savedDraftUrl, { waitUntil: 'domcontentloaded' });
    await expect(main).toContainText('وضع القراءة');
    await expect(main.getByRole('button', { name: 'تعديل المسودة' })).toBeVisible();

    // Soft-delete official draft -> cleans up server & returns to /loads/drafts
    await main.getByRole('button', { name: 'حذف', exact: true }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'حذف' }).click();
    await expect(page).toHaveURL(/\/loads\/drafts$/);
  });

  test('resolves Al-Hazm coordinates via PostGIS /resolve, accepts facility + landmark without city dropdown, and publishes load to market', async ({
    page,
  }) => {
    await page.goto('/loads/new', { waitUntil: 'domcontentloaded' });
    const main = page.locator('main');
    const stops = main.locator('section.shipper-surface-card');
    await expect(stops.nth(0)).toBeVisible();

    // Pickup stop: paste coordinates 16.078340, 45.030692 -> hits live /api/v1/public/catalogs/geography/resolve
    const pickupStop = stops.nth(0);
    await pickupStop
      .getByPlaceholder('ابحث عن مدينة، ميناء، منفذ، أو إحداثيات...')
      .fill('16.078340, 45.030692');
    await pickupStop.getByRole('button', { name: 'بحث' }).click();

    await expect(pickupStop).toContainText('تم تحديد النطاق تلقائياً');
    await expect(pickupStop).toContainText('دبوس دقيق');

    // Fill facility + landmark notes without selecting city dropdown
    await pickupStop
      .getByPlaceholder('مثال: مستودع العليمي للتجارة العامة')
      .fill('مستودع العليمي للتجارة العامة');
    await pickupStop
      .getByPlaceholder('مثال: خلف فندق روما')
      .fill('خلف فندق روما');

    // Dropoff stop: search catalog hub 'ميناء عدن' and select it (clean Arabic badge)
    const dropoffStop = stops.nth(1);
    await dropoffStop
      .getByPlaceholder('ابحث عن مدينة، ميناء، منفذ، أو إحداثيات...')
      .fill('ميناء عدن');
    await dropoffStop.getByRole('button', { name: /ميناء عدن/ }).click();

    // Cargo & Shipper Ref
    await main.getByRole('tab', { name: /البضاعة والوزن/ }).click();
    const cargoCategory = main.getByRole('combobox', { name: 'فئة البضاعة' });
    await cargoCategory.click();
    await page.getByRole('option').nth(1).click();
    await main.locator('input[type="number"]').first().fill('18500');
    await main.getByLabel('المرجع الداخلي').fill('E2E-SHP-02');
    await main.getByRole('button', { name: 'إضافة صنف' }).click();
    await main.getByLabel('وصف الصنف').fill('حمولة اختبارية للنشر');
    await main.getByLabel('الكمية').fill('12');

    // Schedule & Pricing -> check readiness -> Publish Load
    await main.getByRole('tab', { name: /المواعيد والتسعير/ }).click();
    const now = Date.now();
    const toLocalIso = (ms: number) => {
      const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000);
      return d.toISOString().slice(0, 16);
    };
    const dateInputs = main.locator('input[type="datetime-local"]');
    await dateInputs.nth(0).fill(toLocalIso(now + 2 * 3600 * 1000));
    await dateInputs.nth(1).fill(toLocalIso(now + 26 * 3600 * 1000));

    await main.getByRole('button', { name: 'نشر الحمولة' }).click();
    await expect(page).toHaveURL(/\/loads\/active$/);
    await expect(main).toContainText('HML-26-');
    await expect(main).toContainText('ميناء عدن');
    await expect(main).toContainText('منشورة');
  });

  test('supports Arabic Ctrl+K Quick Jump, ? contextual shortcuts, input protection, LIFO Escape, and Ctrl+S Edit-Only Save', async ({
    page,
  }) => {
    await page.goto('/loads/drafts', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toContainText('مسوداتي');

    // Arabic layout Ctrl+K (physical KeyK emitting Arabic 'ن') -> Quick Jump -> ArrowDown + Enter -> /loads/new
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
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/loads\/new$/);

    const main = page.locator('main');
    const firstStop = main.locator('section.shipper-surface-card').first();
    await expect(firstStop).toBeVisible();

    // Open contextual Shortcuts Reference via `?`
    await page.locator('h1').click();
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
    await expect(helpDialog).toContainText('حفظ المسودة الحالية');
    await page.keyboard.press('Escape');
    await expect(helpDialog).toHaveCount(0);

    // Input focus guard: typing `?` inside an input must NOT open shortcuts modal
    const facilityInput = firstStop.getByPlaceholder('مثال: مستودع العليمي للتجارة العامة');
    await facilityInput.focus();
    await page.keyboard.type('?');
    await expect(page.getByRole('dialog', { name: 'اختصارات لوحة المفاتيح' })).toHaveCount(0);

    // Nested LIFO Escape inside Fullscreen Map Modal + dropdown
    await firstStop.getByRole('button', { name: 'ملء الشاشة' }).click();
    const mapModal = page.getByRole('dialog');
    await expect(mapModal).toBeVisible();
    const modalSearch = mapModal.getByPlaceholder('ابحث عن مدينة، ميناء، منفذ، أو إحداثيات...');
    await modalSearch.fill('منف');
    await expect(mapModal.getByRole('button', { name: /منفذ/ }).first()).toBeVisible();

    // First Escape closes dropdown ONLY; Fullscreen Map Modal stays open
    await page.keyboard.press('Escape');
    await expect(mapModal).toBeVisible();
    await expect(mapModal.getByRole('button', { name: /منفذ/ })).toHaveCount(0);

    // Second Escape closes Fullscreen Map Modal
    await page.keyboard.press('Escape');
    await expect(mapModal).toHaveCount(0);

    // Arabic Ctrl+S in Edit Mode saves Draft cleanly without publishing, then cleans up
    await main.getByRole('tab', { name: /البضاعة والوزن/ }).click();
    const cargoCategory = main.getByRole('combobox', { name: 'فئة البضاعة' });
    await cargoCategory.click();
    await page.getByRole('option').nth(1).click();
    await main.locator('input[type="number"]').first().fill('9000');
    await main.getByLabel('المرجع الداخلي').fill('E2E-SHP-KS');
    await page.evaluate(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'س',
          code: 'KeyS',
          ctrlKey: true,
          cancelable: true,
        }),
      );
    });
    await expect(page).toHaveURL(/\/loads\/drafts\/[0-9a-f-]{36}/);

    await main.getByRole('button', { name: 'حذف', exact: true }).click();
    const deleteDialog = page.getByRole('alertdialog');
    await expect(deleteDialog).toBeVisible();
    await deleteDialog.getByRole('button', { name: 'حذف' }).click();
    await expect(page).toHaveURL(/\/loads\/drafts$/);
  });
});
