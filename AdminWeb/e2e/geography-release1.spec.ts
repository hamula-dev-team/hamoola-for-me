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
    // Fall back to environment PGPASSWORD when user-secrets is unavailable.
  }
  return process.env.PGPASSWORD ?? 'postgres';
}

function cleanupTempGeographyRows() {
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
        "DELETE FROM administration.cities WHERE name_en = 'Playwright Temp City';",
      ],
      { env: { ...process.env, PGPASSWORD: pgPassword }, stdio: 'ignore' },
    );
  } catch {
    // Ignore cleanup errors if DB is unavailable.
  }
}

test.describe('Release 1 Geography & Locations Simplification', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('hamoola.adminweb.activeRole', 'SuperAdmin');
      window.localStorage.setItem('hamoola.adminweb.lang', 'ar');
      window.localStorage.setItem('hamoola.adminweb.theme', 'light');
    });
  });

  test.afterAll(() => {
    cleanupTempGeographyRows();
  });

  test('navigates grouped sidebar, separates directory scopes, hides maps-center daily, and verifies readiness gate', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/catalogs/geography');
    // Daily tabs strictly exclude maps-center, sit in a single compact bordered bar, and sidebar has no duplicated sub-items
    const tablist = page.getByRole('tablist').first();
    await expect(tablist).toBeVisible();
    const tabs = tablist.getByRole('tab');
    await expect(tabs).toHaveCount(3);
    await expect(tablist).not.toContainText('مركز الخرائط والحدود');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('إدارة الجغرافيا والمواقع');
    const desktopSidebar = page.getByTestId('desktop-sidebar');
    await desktopSidebar.hover({ position: { x: 36, y: 120 } });
    await expect(desktopSidebar).toContainText('إدارة الجغرافيا والمواقع');
    await expect(desktopSidebar.getByText('الدليل الجغرافي')).toHaveCount(0);
    await expect(desktopSidebar.getByText('التغطية والجاهزية')).toHaveCount(0);
    await expect(desktopSidebar.getByText('مقترحات المواقع')).toHaveCount(0);
    await page.mouse.move(700, 300);

    // Directory switcher separates Admin Tree, Cities Directory, Hubs Directory
    await page.getByRole('tab', { name: 'المدن والقرى' }).click();
    await expect(page.getByRole('table')).toContainText('عدن');
    await expect(page.getByRole('table')).toContainText('الحزم');
    await page.getByRole('tab', { name: 'المرافق اللوجستية' }).click();
    await expect(page.getByRole('table')).toContainText('ميناء عدن');

    // Return to Admin Tree and click clickable Yemen row (Bug #1), check local 1-based numbering (Bug #2) & market hidden clarity (Bug #3)
    await page.getByRole('tab', { name: 'الدول والتقسيمات الإدارية' }).click();
    await page.locator('tbody tr').filter({ hasText: 'اليمن' }).first().click();
    await expect(page.locator('tbody tr')).toHaveCount(22);
    await expect(page.locator('tbody tr').first()).toContainText('1');

    // Readiness route: Operational market readiness KPIs & actions without technical fetch logs
    await page.goto('/catalogs/geography/readiness');
    await expect(page.locator('main')).toContainText('الجاهزية التشغيلية للسوق');
    await expect(page.locator('main')).not.toContainText('سجل دفعات تحديث الحدود');
    await expect(page.locator('main')).toContainText('جميع العناصر موثقة ومكتملة');
    await expect(page.getByRole('button', { name: 'فتح الدليل' }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'إضافة مدن للتفعيل' }).first()).toBeVisible();

    // SuperAdmin-only Advanced Geographic Tools gate -> independent workspace
    const mapsCenterBtn = page.getByRole('button', {
      name: /فتح الأدوات الجغرافية المتقدمة/,
    });
    await expect(mapsCenterBtn).toBeVisible();
    await mapsCenterBtn.click();
    await expect(page).toHaveURL(/\/governance\/geography-tools/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'مركز مصادر الخرائط والحدود الرسمية',
    );
    await expect(page.getByRole('button', { name: /المصادر والتراخيص وسجل الاستيراد/ })).toBeVisible();
    await page.getByRole('button', { name: /المصادر والتراخيص وسجل الاستيراد/ }).click();
    await expect(page.locator('main')).toContainText('OCHA_HDX');

    expect(errors).toEqual([]);
  });

  test('auto-resolves governorate for cross-governorate hub search (Bug #5) and keeps single modal DOM + canvas (Bug #6)', async ({
    page,
  }) => {
    await page.route('**nominatim.openstreetmap.org/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            place_id: 777123,
            lat: '12.785500',
            lon: '45.018700',
            display_name: 'ميناء عدن، عدن، اليمن',
            name: 'ميناء عدن',
            boundingbox: ['12.775', '12.795', '45.008', '45.028'],
            namedetails: { 'name:ar': 'ميناء عدن', 'name:en': 'Port of Aden' },
            address: { state: 'عدن', city: 'عدن', country_code: 'ye' },
          },
        ]),
      });
    });

    await page.goto('/catalogs/geography');
    // Drill into اليمن -> صنعاء (sub-regions) -> همدان
    await page.locator('tbody tr').filter({ hasText: 'اليمن' }).first().click();
    const sanaaRow = page.locator('tbody tr').filter({ hasText: 'صنعاء' }).first();
    await sanaaRow.getByRole('button', { name: /مديري/ }).first().click();
    await page.locator('tbody tr').filter({ hasText: 'همدان' }).first().click();

    // Switch region scope to Logistics Hubs and open Add Hub modal
    await page.getByRole('button', { name: 'المرافق اللوجستية' }).click();
    await page.getByRole('button', { name: /إضافة مرفق لوجستي/ }).first().click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    // Check single DOM dialog + form + canvas & body scroll lock (Bug #6)
    await expect(dialog.locator('canvas')).toHaveCount(1, { timeout: 8000 });
    const initialCounts = await page.evaluate(() => ({
      dialogs: document.querySelectorAll('[role="dialog"]').length,
      canvases: document.querySelectorAll('[role="dialog"] canvas').length,
      overflow: document.body.style.overflow,
    }));
    expect(initialCounts.dialogs).toBe(1);
    expect(initialCounts.canvases).toBe(1);
    expect(initialCounts.overflow).toBe('hidden');

    // Toggle map fullscreen twice -> still strictly 1 canvas
    await dialog.getByRole('button', { name: 'ملء الشاشة' }).click();
    await expect(page.locator('canvas')).toHaveCount(1, { timeout: 8000 });
    await page.getByRole('button', { name: 'اعتماد وإغلاق' }).first().click();
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('canvas')).toHaveCount(1, { timeout: 8000 });

    // Search "ميناء عدن" inside modal opened from Hamdan -> auto-resolves to Aden Governorate with zero OutsideAssignedRegion block (Bug #5)
    const mapSearch = dialog.locator('#geo-map-search');
    await mapSearch.fill('ميناء عدن');
    const candidateBtn = dialog
      .locator('button')
      .filter({ hasText: 'ميناء عدن', hasNotText: 'في الدليل' })
      .first();
    await expect(candidateBtn).toBeVisible({ timeout: 5000 });
    await candidateBtn.click();

    await expect(dialog).toContainText('تم التحديد تلقائياً من الخريطة: عدن', { timeout: 5000 });
    await expect(dialog).toContainText('تنبيه تكرار');
    await expect(dialog).not.toContainText('خارج نطاق المحافظة');
  });

  test('creates & cleans up a disposable city, and passes 390px + 1440px AR/EN Light/Dark without horizontal overflow', async ({
    page,
  }) => {
    cleanupTempGeographyRows();
    await page.goto('/catalogs/geography');
    await page.getByRole('tab', { name: 'المدن والقرى' }).click();
    await page.getByRole('button', { name: /إضافة مدينة/ }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.locator('#geo-name-ar').fill('مختبر بلاي رايت المؤقت');
    await dialog.locator('#geo-name-en').fill('Playwright Temp City');
    await dialog.getByRole('button', { name: /خيارات متقدمة/ }).click();
    await dialog.locator('#geo-lat').fill('12.801200');
    await dialog.locator('#geo-lng').fill('45.032100');
    await dialog.locator('#geo-radius').fill('5');

    await expect(dialog).toContainText('تم التحديد تلقائياً من الخريطة: عدن', { timeout: 5000 });
    await dialog.getByRole('button', { name: /إنشاء/ }).click();
    await expect(dialog).toBeHidden({ timeout: 8000 });
    await expect(page.getByRole('table')).toContainText('مختبر بلاي رايت المؤقت', { timeout: 8000 });

    // Responsive check at 390px mobile and 1440px desktop + Dark + EN
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(mobileOverflow).toBe(false);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => {
      window.localStorage.setItem('hamoola.adminweb.lang', 'en');
      window.localStorage.setItem('hamoola.adminweb.theme', 'dark');
    });
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const enOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(enOverflow).toBe(false);
  });

  test('supports smart country admin-label presets + custom option, per-row View, and level-wide View All on Map', async ({
    page,
  }) => {
    await page.goto('/catalogs/geography');
    await expect(page.locator('tbody tr').first()).toBeVisible();

    // 1. Add Country modal: picking Oman auto-fills Governorate + Wilayat presets, and switching L2 to Custom opens inputs
    await page.getByRole('button', { name: /إضافة دولة/ }).first().click();
    const addDialog = page.getByRole('dialog');
    await expect(addDialog).toBeVisible();

    const worldSearch = addDialog.locator('#geo-world-country-search');
    await worldSearch.click();
    await worldSearch.fill('OM');
    await addDialog.locator('button').filter({ hasText: 'OM' }).first().click();

    await expect(addDialog.locator('#geo-l1-preset')).toHaveValue('governorate');
    await expect(addDialog.locator('#geo-l2-preset')).toHaveValue('wilayat');

    await addDialog.locator('#geo-l2-preset').selectOption('__custom__');
    await expect(addDialog.locator('#geo-l2-ar')).toBeVisible();
    await expect(addDialog.locator('#geo-l2-en')).toBeVisible();
    await addDialog.getByRole('button', { name: 'إلغاء' }).click();
    await page.getByRole('button', { name: 'تجاهل التعديلات' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // 2. View All on Map works at Countries level + per-row View button opens single-country map preview
    await page.getByRole('button', { name: 'عرض الكل على الخريطة' }).click();
    const overviewDialog = page.getByRole('dialog');
    await expect(overviewDialog).toBeVisible();
    await expect(overviewDialog.locator('canvas')).toHaveCount(1, { timeout: 8000 });
    await expect(overviewDialog).toContainText('اليمن');
    await expect(overviewDialog).toContainText('السعودية');
    await overviewDialog.getByRole('button', { name: 'إغلاق', exact: true }).click();

    await page.getByRole('button', { name: 'عرض اليمن' }).click();
    const countryViewDialog = page.getByRole('dialog');
    await expect(countryViewDialog).toContainText('عرض على الخريطة — اليمن');
    await expect(countryViewDialog.locator('canvas')).toHaveCount(1, { timeout: 8000 });
    await countryViewDialog.getByRole('button', { name: 'إغلاق', exact: true }).click();

    // 3. Per-row View on Logistics Hub & Region
    await page.locator('tbody tr').filter({ hasText: 'اليمن' }).first().click();
    await expect(page.getByRole('button', { name: 'عرض الكل على الخريطة' })).toBeVisible();
    await page.getByRole('button', { name: 'عرض عدن' }).first().click();
    const regionViewDialog = page.getByRole('dialog');
    await expect(regionViewDialog).toContainText('عرض على الخريطة — عدن');
    await expect(regionViewDialog.locator('canvas')).toHaveCount(1, { timeout: 8000 });
    await regionViewDialog.getByRole('button', { name: 'إغلاق', exact: true }).click();

    await page.getByRole('tab', { name: 'المرافق اللوجستية' }).click();
    await page.getByRole('button', { name: 'عرض ميناء عدن' }).first().click();
    const hubViewDialog = page.getByRole('dialog');
    await expect(hubViewDialog).toContainText('عرض على الخريطة — ميناء عدن');
    await expect(hubViewDialog.locator('canvas')).toHaveCount(1, { timeout: 8000 });
    await hubViewDialog.getByRole('button', { name: 'إغلاق', exact: true }).click();
  });

  test('enforces SuperAdmin-only isolation for Advanced Geographic Tools and responsive AR/EN Light/Dark readiness + tools views', async ({
    page,
  }) => {
    // 1. Switch role to Admin: Readiness works, but Governance link & readiness bridge & /governance/geography-tools are blocked
    await page.addInitScript(() => {
      window.localStorage.setItem('hamoola.adminweb.activeRole', 'Admin');
    });

    await page.goto('/catalogs/geography/readiness', { waitUntil: 'networkidle' });
    await expect(page.locator('main')).toContainText('الجاهزية التشغيلية للسوق');
    await expect(page.locator('main')).not.toContainText('الأدوات الجغرافية المتقدمة');

    // Expand desktop sidebar by hover and verify Governance Geography Tools link is absent for Admin
    const sidebar = page.getByTestId('desktop-sidebar');
    await sidebar.hover();
    await expect(sidebar).not.toContainText('الأدوات الجغرافية');

    // Direct navigation to /governance/geography-tools as Admin must block technical workspace
    await page.goto('/governance/geography-tools', { waitUntil: 'networkidle' });
    await expect(page.getByRole('button', { name: /المصادر والتراخيص وسجل الاستيراد/ })).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText('OCHA_HDX');

    // 2. Restore SuperAdmin and verify Readiness quick action -> Directory NeedsReview + AR/EN Light/Dark no overflow
    await page.addInitScript(() => {
      window.localStorage.setItem('hamoola.adminweb.activeRole', 'SuperAdmin');
    });

    await page.goto('/catalogs/geography/readiness', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'فتح الدليل' }).first().click();
    await expect(page.getByRole('tab', { name: 'الدليل الجغرافي' })).toHaveAttribute('aria-selected', 'true');

    // Check /governance/geography-tools across 390px + 1440px, AR/EN, Light/Dark
    await page.goto('/governance/geography-tools', { waitUntil: 'networkidle' });
    await expect(page.getByRole('button', { name: /سجل الإصدارات والاستعادة/ })).toBeVisible();

    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => {
        window.localStorage.setItem('hamoola.adminweb.lang', 'en');
        window.localStorage.setItem('hamoola.adminweb.theme', 'dark');
      });
      await page.reload({ waitUntil: 'networkidle' });
      const enDarkOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(enDarkOverflow).toBeLessThanOrEqual(1);

      await page.evaluate(() => {
        window.localStorage.setItem('hamoola.adminweb.lang', 'ar');
        window.localStorage.setItem('hamoola.adminweb.theme', 'light');
      });
      await page.reload({ waitUntil: 'networkidle' });
      const arLightOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(arLightOverflow).toBeLessThanOrEqual(1);
    }
  });
});
