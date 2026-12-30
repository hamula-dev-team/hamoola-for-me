import crypto from 'node:crypto';
import { expect, test } from '@playwright/test';
import {
  API_BASE_URL,
  SUPER_ADMIN_STAFF,
  authenticateAdminPage,
  cleanupSyntheticUsers,
  randomPhoneSuffix,
  removeTestFiles,
  runSql,
  signStaffJwt,
  sqlQuote,
  writeTestPngToStorage,
} from './helpers/e2eDbAndAuth.ts';

const createdUserIds: string[] = [];
const createdFiles: string[] = [];

function seedVerifiedShipperViaApiAndDb() {
  const userId = crypto.randomUUID();
  const accountId = crypto.randomUUID();
  const requestId = crypto.randomUUID();
  const attachmentId = crypto.randomUUID();
  const phoneSuffix = randomPhoneSuffix();
  const phone = `77${phoneSuffix}`;
  const fullName = `شاحن_اختبار ${phoneSuffix}`;
  const storageKey = `verification/e2e-${userId}/${requestId}/ID_FRONT_${attachmentId}.png`;
  const writtenPath = writeTestPngToStorage(storageKey);

  createdUserIds.push(userId);
  createdFiles.push(writtenPath);

  runSql(`
    BEGIN;
    INSERT INTO identity.users (
      id, country_code, phone_number, is_phone_verified, global_status,
      preferred_language, primary_role, first_name, second_name, third_name, last_name
    ) VALUES (
      ${sqlQuote(userId)}, '+967', ${sqlQuote(phone)}, TRUE, 'ACTIVE',
      'ar', 'SHIPPER', 'شاحن', 'اختبار', 'ملفات', ${sqlQuote(phoneSuffix)}
    );
    INSERT INTO identity.user_portal_accounts (
      id, user_id, portal_code, account_type, verification_status, verified_at, account_status
    ) VALUES (
      ${sqlQuote(accountId)}, ${sqlQuote(userId)}, 'SHIPPER_APP', 'SHIPPER_INDIVIDUAL', 'UNVERIFIED', NULL, 'ACTIVE'
    );
    INSERT INTO verification.requests (
      id, user_id, portal_account_id, request_type, attempt_number, status, submitted_at, created_at, updated_at
    ) VALUES (
      ${sqlQuote(requestId)}, ${sqlQuote(userId)}, ${sqlQuote(accountId)}, 'PERSONAL_ID', 1, 'DRAFT',
      NULL, NOW() - INTERVAL '6 minutes', NOW() - INTERVAL '5 minutes'
    );
    INSERT INTO verification.id_drafts (
      request_id, first_name, second_name, third_name, last_name,
      id_document_type, nationality_code, id_number, id_issuing_authority,
      id_issue_date, id_expiry_date, place_of_birth, date_of_birth
    ) VALUES (
      ${sqlQuote(requestId)}, 'شاحن', 'اختبار', 'ملفات', ${sqlQuote(phoneSuffix)},
      'NATIONAL_ID', 'YE', ${sqlQuote(`IDP${phoneSuffix}`)}, 'الأحوال المدنية',
      '2020-01-01', '2030-01-01', 'صنعاء', '1994-03-03'
    );
    INSERT INTO verification.request_sections (
      request_id, section_type, status, submitted_at
    ) VALUES (
      ${sqlQuote(requestId)}, 'PERSONAL_ID', 'DRAFT', NULL
    );
    INSERT INTO documents.attachments (
      id, request_id, document_type, file_storage_key, mime_type, file_size_bytes, section_type
    ) VALUES (
      ${sqlQuote(attachmentId)}, ${sqlQuote(requestId)}, 'ID_FRONT', ${sqlQuote(storageKey)},
      'image/png', 67, 'PERSONAL_ID'
    );
    UPDATE verification.request_sections
    SET status = 'SUBMITTED', submitted_at = NOW() - INTERVAL '5 minutes'
    WHERE request_id = ${sqlQuote(requestId)} AND section_type = 'PERSONAL_ID';
    UPDATE verification.requests
    SET status = 'SUBMITTED', submitted_at = NOW() - INTERVAL '5 minutes'
    WHERE id = ${sqlQuote(requestId)};
    COMMIT;
  `);

  return { userId, accountId, requestId, fullName, phone, phoneSuffix };
}

function seedDeletionRequestForUser(userId: string) {
  const deletionId = crypto.randomUUID();
  runSql(`
    INSERT INTO identity.account_deletion_requests (
      id, user_id, user_reason, status, requested_at_utc
    ) VALUES (
      ${sqlQuote(deletionId)}, ${sqlQuote(userId)}, 'طلب حذف اختباري من E2E', 'PENDING', NOW() - INTERVAL '2 minutes'
    );
    UPDATE identity.users SET global_status = 'PENDING_DELETION' WHERE id = ${sqlQuote(userId)};
  `);
  return deletionId;
}

test.use({ channel: 'chrome' });

test.describe('AdminWeb Profiles, Identity, AuditLogs & Staff Governance (E2E-PR/ID/AU/ST)', () => {
  test.afterAll(() => {
    cleanupSyntheticUsers(createdUserIds);
    removeTestFiles(createdFiles);
  });

  test('E2E-PR-01 & E2E-PR-02: /shippers, /drivers, /partners, /users + ExpiryRadarBar + ApprovedDocumentsGrid + OperationalStatusModal + 409 Conflict', async ({
    page,
  }) => {
    const superToken = signStaffJwt(SUPER_ADMIN_STAFF);
    const seeded = seedVerifiedShipperViaApiAndDb();

    // Approve via real API so profiles.identities, profiles.shippers, documents.approved_attachments are created atomically
    const pickRes = await fetch(
      `${API_BASE_URL}/api/v1/verification/admin/requests/${seeded.requestId}/pick`,
      { method: 'POST', headers: { Authorization: `Bearer ${superToken}` } },
    );
    expect(pickRes.status).toBe(200);

    const decideRes = await fetch(
      `${API_BASE_URL}/api/v1/verification/admin/requests/${seeded.requestId}/decide`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${superToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          assignmentVersion: 1,
          sectionDecisions: [{ sectionType: 'PERSONAL_ID', decision: 'APPROVE' }],
        }),
      },
    );
    expect(decideRes.status).toBe(200);

    const shipperId = runSql(
      `SELECT id FROM profiles.shippers WHERE portal_account_id = ${sqlQuote(seeded.accountId)} LIMIT 1;`,
    );
    expect(shipperId).toMatch(/^[0-9a-f-]{36}$/i);

    await authenticateAdminPage(page, superToken, 'ar');

    // E2E-PR-01: /users, /drivers, /partners, /shippers + ExpiryRadarBar
    for (const route of ['/users', '/drivers', '/partners', '/shippers']) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('main')).toBeVisible();
    }

    // On /shippers: ExpiryRadarBar pills
    await page.getByRole('button', { name: /ساري/ }).first().click();
    await page.getByRole('button', { name: /ينتهي خلال/ }).first().click();
    await page.getByRole('button', { name: /منتهي الصلاحية/ }).first().click();
    await page.getByRole('button', { name: /الكل/ }).first().click();

    // E2E-PR-02: Shipper detail -> ApprovedDocumentsGrid + OperationalStatusModal + 409 Conflict
    await page.goto(`/shippers/${shipperId}`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main')).toContainText(seeded.phone);

    // ApprovedDocumentsGrid preview modal (DOCUMENTS tab if present)
    const docsTab = page.getByRole('button', { name: /الوثائق/ }).first();
    if (await docsTab.isVisible().catch(() => false)) {
      await docsTab.click();
      const docBtn = page.locator('main button', { hasText: 'PNG' }).first();
      if (await docBtn.isVisible().catch(() => false)) {
        await docBtn.click();
        await expect(page.getByRole('dialog')).toBeVisible();
        await page.getByRole('dialog').getByRole('button', { name: /إغلاق/ }).first().click();
      }
    }

    // Trigger 409 Conflict by bumping profiles.shippers.updated_at (xmin) in DB before submitting modal
    await page.getByRole('button', { name: /تعليق/ }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    runSql(`UPDATE profiles.shippers SET updated_at = NOW() + INTERVAL '1 second' WHERE id = ${sqlQuote(shipperId)};`);
    await page.locator('#status-cascade-reason').fill('اختبار تعارض 409');
    await page.getByRole('dialog').getByRole('button', { name: /تأكيد/ }).click();
    await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible({ timeout: 8000 });

    // Close modal, reload fresh rowVersion, and submit valid suspend
    await page.getByRole('dialog').getByRole('button', { name: /إلغاء/ }).click();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /تعليق/ }).first().click();
    await page.locator('#status-cascade-reason').fill('تعليق تشغيلي اختباري E2E');
    await page.getByRole('dialog').getByRole('button', { name: /تأكيد/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 8000 });

    // Verify audit.logs recorded the profile status change
    const auditCount = runSql(
      `SELECT count(*) FROM audit.logs WHERE target_id = ${sqlQuote(shipperId)} OR target_id = ${sqlQuote(seeded.userId)};`,
    );
    expect(Number(auditCount)).toBeGreaterThanOrEqual(1);
  });

  test('E2E-ID-01..03: IdentityUsersDirectoryPage, IdentityUserDetailPage (preferredLanguage read-only), AccountDeletionRequestsPage', async ({
    page,
  }) => {
    const superToken = signStaffJwt(SUPER_ADMIN_STAFF);
    const seeded = seedVerifiedShipperViaApiAndDb();

    await authenticateAdminPage(page, superToken, 'ar');

    // E2E-ID-01: IdentityUsersDirectoryPage 5 tabs, search, role filter
    await page.goto('/identity/users', { waitUntil: 'domcontentloaded' });
    const tabNames = [
      'حسابات جديدة (غير موثّقة)',
      'موثّقون للعمل',
      'بانتظار الحذف',
      'مقفلون ومحظورون',
      'الأرشيف (المحذوفون)',
    ];
    for (const name of tabNames) {
      await expect(page.getByRole('tab', { name: new RegExp(name.replace(/[()]/g, '\\$&')) })).toBeVisible();
    }
    await page.getByRole('tab', { name: /حسابات جديدة/ }).click();
    await page.locator('input[type="text"]').first().fill(seeded.phone);
    await expect(page.locator('main')).toContainText(seeded.phone, { timeout: 8000 });

    // E2E-ID-02: IdentityUserDetailPage
    await page.goto(`/identity/users/${seeded.userId}`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('اللغة المفضلة')).toBeVisible();

    // Explicitly assert preferredLanguage card is read-only with ZERO edit buttons inside its container
    const langCard = page.locator('div', { hasText: 'اللغة المفضلة' }).filter({ hasText: /العربية|English/ }).last();
    await expect(langCard).toBeVisible();
    await expect(langCard.locator('button, select, input')).toHaveCount(0);

    // Overview / Sessions & OTP / Terms tabs
    await page.getByRole('tab', { name: 'الجلسات النشطة ورموز التحقق' }).click();
    await page.getByRole('tab', { name: 'موافقات الشروط' }).click();
    await page.getByRole('tab', { name: 'نظرة عامة وبوابات المستخدم' }).click();

    // E2E-ID-03: AccountDeletionRequestsPage (pending / history, reject with mandatory reason, approve)
    seedDeletionRequestForUser(seeded.userId);
    await page.goto('/identity/deletion-requests', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: 'قيد الانتظار' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'السجل التاريخي' })).toBeVisible();
    await expect(page.locator('main')).toContainText(seeded.phone);

    // Reject modal -> empty validation -> fill reason -> confirm
    const card = page.locator('article', { hasText: seeded.phone });
    await card.getByRole('button', { name: /رفض/ }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const confirmBtn = page.getByRole('dialog').getByRole('button', { name: /رفض|تأكيد/ }).last();
    await confirmBtn.click();
    // Modal stays open because reason is mandatory
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('dialog').locator('textarea, input').first().fill('رفض اختباري للتحقق من السبب الإلزامي');
    await confirmBtn.click();
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 8000 });

    // Switch to history tab and confirm it appears there
    await page.getByRole('button', { name: 'السجل التاريخي' }).click();
    await expect(page.locator('main')).toContainText(seeded.phone);
  });

  test('E2E-AU-01 & E2E-ST-01: AuditLogsPage (KPIs, categories, all filters, action labels, local time, pagination) and DepartmentsStaffPage', async ({
    page,
  }) => {
    const superToken = signStaffJwt(SUPER_ADMIN_STAFF);
    await authenticateAdminPage(page, superToken, 'ar');

    // E2E-AU-01: AuditLogsPage
    await page.goto('/audit-logs', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('tbody tr').first()).toBeVisible({ timeout: 10000 });

    // 0. Assert zero UUID or date inputs on AuditLogsPage
    await expect(page.getByLabel('معرف الموظف (UUID)')).toHaveCount(0);
    await expect(page.getByLabel('معرف السجل المستهدف (UUID)')).toHaveCount(0);
    await expect(page.locator('input[type="date"]')).toHaveCount(0);

    // 1. 4 KPI cards
    for (const kpiTitle of [
      'إجمالي الحركات المسجلة',
      'عمليات الاعتماد الناجحة',
      'حالات الرفض وتنبيهات الأمان',
      'تغييرات الإدارة والسياسات',
    ]) {
      await expect(page.locator('main').getByText(kpiTitle)).toBeVisible();
    }

    // 2. 4 Category tabs
    for (const tabName of ['الكل', 'عمليات التوثيق', 'الدخول والأمان', 'الإدارة والسياسات']) {
      const tab = page.getByRole('tab', { name: tabName });
      await expect(tab).toBeVisible();
      await tab.click();
    }
    await page.getByRole('tab', { name: 'الكل' }).click();

    // 3. Action filter: assert real action codes do NOT render as "تحديث إعدادات النظام"
    //    and selecting PROFILES_SHIPPER_STATUS_SUSPENDED preserves other actionCode options
    const actionSelect = page.getByLabel('نوع العملية');
    await expect(actionSelect).toBeVisible();
    const initialOptionCount = await actionSelect.locator('option').count();
    for (const code of [
      'VERIFICATION_DOSSIER_DECIDED',
      'PROFILES_SHIPPER_STATUS_SUSPENDED',
      'IDENTITY_DELETION_REJECTED',
    ]) {
      const opt = actionSelect.locator(`option[value="${code}"]`);
      if ((await opt.count()) > 0) {
        await expect(opt).not.toHaveText('تحديث إعدادات النظام');
      }
    }
    expect(initialOptionCount).toBeGreaterThanOrEqual(2);

    const suspendedOpt = actionSelect.locator('option[value="PROFILES_SHIPPER_STATUS_SUSPENDED"]');
    if ((await suspendedOpt.count()) > 0) {
      await actionSelect.selectOption('PROFILES_SHIPPER_STATUS_SUSPENDED');
      await expect(actionSelect.locator('option')).toHaveCount(initialOptionCount);
    } else {
      await actionSelect.selectOption({ index: 1 });
      await expect(actionSelect.locator('option')).toHaveCount(initialOptionCount);
    }
    await actionSelect.selectOption('ALL');

    // 4. Target schema filter & cascading filters verification
    const schemaSelect = page.getByLabel('القسم / النطاق');

    // 4a. Selecting VERIFICATION tab disables redundant targetSchemaFilter
    await page.getByRole('tab', { name: 'عمليات التوثيق' }).click();
    await expect(schemaSelect).toBeDisabled();

    // 4b. Selecting SECURITY tab narrows targetSchemaFilter (no verification/rbac/settings)
    //     and narrows actionFilter to security actions
    await page.getByRole('tab', { name: 'الدخول والأمان' }).click();
    await expect(schemaSelect).toBeEnabled();
    await expect(schemaSelect.locator('option[value="verification"]')).toHaveCount(0);
    await expect(schemaSelect.locator('option[value="rbac"]')).toHaveCount(0);
    await expect(schemaSelect.locator('option[value="settings"]')).toHaveCount(0);
    await expect(actionSelect.locator('option[value="VERIFICATION_DOSSIER_DECIDED"]')).toHaveCount(0);
    await expect(actionSelect.locator('option[value="ROLE_UPDATED"]')).toHaveCount(0);
    await expect(actionSelect.locator('option[value="PERMISSION_UPDATED"]')).toHaveCount(0);

    // 4c. Back to ALL tab: selecting targetSchemaFilter = 'rbac' narrows actionFilter to rbac actions
    //     and auto-resets incompatible actionFilter to 'ALL'
    await page.getByRole('tab', { name: 'الكل' }).click();
    if ((await schemaSelect.locator('option[value="rbac"]').count()) > 0) {
      const nonRbacAction = actionSelect.locator('option[value="STAFF_LOGIN_SUCCESS"]');
      if ((await nonRbacAction.count()) > 0) {
        await actionSelect.selectOption('STAFF_LOGIN_SUCCESS');
      } else {
        await actionSelect.selectOption({ index: 1 });
      }
      await schemaSelect.selectOption('rbac');
      await expect(actionSelect).toHaveValue('ALL');
      const rbacActionValues = await actionSelect
        .locator('option')
        .evaluateAll((opts) =>
          opts.map((o) => (o as HTMLOptionElement).value).filter((v) => v !== 'ALL'),
        );
      expect(rbacActionValues.length).toBeGreaterThan(0);
      for (const code of rbacActionValues) {
        expect(['PERMISSION_UPDATED', 'ROLE_UPDATED']).toContain(code);
      }
    }

    for (const schema of ['profiles', 'identity', 'verification']) {
      if ((await schemaSelect.locator(`option[value="${schema}"]`).count()) > 0) {
        await schemaSelect.selectOption(schema);
        await expect(page.locator('main')).toBeVisible();
      }
    }
    await schemaSelect.selectOption('ALL');

    // 5. Server-side search box + empty state + Reset filters button
    const auditSearch = page.locator('input[type="search"]').first();
    await auditSearch.fill('ZZZ_NON_EXISTENT_AUDIT_QUERY_999');
    await expect(page.getByText('لا توجد سجلات مطابقة')).toBeVisible({ timeout: 8000 });

    await page.getByRole('button', { name: 'عرض كل السجلات' }).click();
    await expect(page.locator('tbody tr').first()).toBeVisible({ timeout: 8000 });

    await auditSearch.fill('HML-EMP-001');
    await expect(page.locator('tbody tr').first()).toContainText('HML-EMP-001', { timeout: 8000 });
    await auditSearch.fill('');
    await expect(page.locator('tbody tr').first()).toBeVisible({ timeout: 8000 });

    // 9. Local timezone check on latest log timestamp
    const latestIso = runSql(
      `SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') FROM audit.logs ORDER BY created_at DESC LIMIT 1;`,
    );
    if (latestIso) {
      const browserLocalTime = await page.evaluate((iso) => {
        const d = new Date(iso);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const hh = String(d.getHours()).padStart(2, '0');
        const min = String(d.getMinutes()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
      }, latestIso);
      await expect(page.locator('tbody tr').first()).toContainText(browserLocalTime);
    }

    // 10. Page size (10, 20, 50, 100) + Previous / Next pagination
    const pageSizeAudit = page.getByLabel('عدد العناصر');
    await pageSizeAudit.selectOption('10');
    await expect(page.locator('tbody tr').first()).toBeVisible({ timeout: 8000 });
    const nextBtn = page.getByRole('button', { name: 'التالي' });
    const prevBtn = page.getByRole('button', { name: 'السابق' });
    if (await nextBtn.isEnabled()) {
      await nextBtn.click();
      await expect(prevBtn).toBeEnabled({ timeout: 8000 });
      await prevBtn.click();
    }
    await pageSizeAudit.selectOption('50');
    await pageSizeAudit.selectOption('100');
    await pageSizeAudit.selectOption('20');

    // 11. Refresh button
    await page.getByRole('button', { name: 'تحديث السجل' }).click();
    await expect(page.locator('tbody tr').first()).toBeVisible({ timeout: 8000 });

    // E2E-ST-01: DepartmentsStaffPage
    await page.goto('/staff', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main')).toContainText('superadmin@hamoola.com');

    // Search filter
    const searchInput = page.locator('input[type="text"], input[type="search"]').first();
    await searchInput.fill('superadmin');
    await expect(page.locator('main')).toContainText('HML-EMP-001');
    await searchInput.fill('');

    // Page size 12 / 24 / 48
    const staffPageSize = page.locator('select').filter({ hasText: '12' }).last();
    if (await staffPageSize.isVisible().catch(() => false)) {
      await staffPageSize.selectOption('24');
      await staffPageSize.selectOption('12');
    }
  });
});
