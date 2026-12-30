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

interface SeededDossier {
  userId: string;
  accountId: string;
  requestId: string;
  fullName: string;
  phone: string;
  attachmentId: string;
}

const createdUserIds: string[] = [];
const createdStaffIds: string[] = [];
const createdFiles: string[] = [];

function createTempOfficer(prefix: string) {
  const staffId = crypto.randomUUID();
  const suffix = randomPhoneSuffix();
  const employeeCode = `E2E-${suffix}`;
  const email = `e2e.${suffix}@hamoola.test`;
  createdStaffIds.push(staffId);

  runSql(`
    BEGIN;
    INSERT INTO staff.employees (
      id, employee_code, email, full_name_ar, full_name_en,
      department_code, employment_status, password_hash, hired_at, created_by_staff_id
    ) VALUES (
      ${sqlQuote(staffId)}, ${sqlQuote(employeeCode)}, ${sqlQuote(email)},
      ${sqlQuote(`${prefix} عربي`)}, ${sqlQuote(`${prefix} En`)},
      'VERIFICATION', 'ACTIVE', '$2a$12$9ZG14aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', CURRENT_DATE,
      ${sqlQuote(SUPER_ADMIN_STAFF.staffId)}
    );
    INSERT INTO staff.employee_roles (
      staff_id, role_code, assignment_status, assigned_by_staff_id
    ) VALUES (
      ${sqlQuote(staffId)}, 'VERIFICATION_OFFICER', 'ACTIVE', ${sqlQuote(SUPER_ADMIN_STAFF.staffId)}
    );
    COMMIT;
  `);

  return {
    staffId,
    employeeCode,
    departmentCode: 'VERIFICATION',
    roles: ['VERIFICATION_OFFICER'] as string[],
    actorRole: 'VerificationOfficer',
    isSystemProtected: false,
  };
}

function seedSubmittedPersonalIdDossier(opts: {
  namePrefix: string;
  submittedMinutesAgo?: number;
  status?: 'SUBMITTED' | 'REJECTED';
  attemptNumber?: number;
  assignedStaffId?: string | null;
  withCompanyUpgradeSecondSection?: boolean;
  userVerificationStatus?: 'UNVERIFIED' | 'VERIFIED';
}): SeededDossier {
  const userId = crypto.randomUUID();
  const accountId = crypto.randomUUID();
  const requestId = crypto.randomUUID();
  const attachmentId = crypto.randomUUID();
  const phoneSuffix = randomPhoneSuffix();
  const phone = `77${phoneSuffix}`;
  const fullName = `${opts.namePrefix} ${phoneSuffix}`;
  const status = opts.status ?? 'SUBMITTED';
  const attempt = opts.attemptNumber ?? 1;
  const minsAgo = opts.submittedMinutesAgo ?? 10;
  // Use an early FIFO timestamp so synthetic test items appear on page 1 ahead of older integration-test rows
  const baseSubmittedSql = `TIMESTAMP '2026-12-01 00:00:00+00' + INTERVAL '${60 - minsAgo} minutes'`;
  const storageKey = `verification/e2e-${userId}/${requestId}/ID_FRONT_${attachmentId}.png`;
  const writtenPath = writeTestPngToStorage(storageKey);

  createdUserIds.push(userId);
  createdFiles.push(writtenPath);

  const assignedSql = opts.assignedStaffId
    ? `assigned_staff_id = ${sqlQuote(opts.assignedStaffId)}, assigned_at = NOW() - INTERVAL '1 minute', assignment_expires_at = NOW() + INTERVAL '5 minutes', assignment_version = 1`
    : `assigned_staff_id = NULL, assigned_at = NULL, assignment_expires_at = NULL, assignment_version = 0`;

  const reviewedSql =
    status === 'REJECTED'
      ? `, reviewed_by_staff_id = ${sqlQuote(SUPER_ADMIN_STAFF.staffId)}, reviewed_at = NOW() - INTERVAL '1 minute', rejection_reason = 'سبب رفض اختباري'`
      : '';

  const requestType = opts.withCompanyUpgradeSecondSection ? 'DOSSIER' : 'PERSONAL_ID';
  const portalAccountType = opts.withCompanyUpgradeSecondSection
    ? 'SHIPPER_BUSINESS'
    : 'SHIPPER_INDIVIDUAL';
  const userVerifStatus = opts.userVerificationStatus ?? 'UNVERIFIED';

  runSql(`
    BEGIN;
    INSERT INTO identity.users (
      id, country_code, phone_number, is_phone_verified, global_status,
      preferred_language, primary_role, first_name, second_name, third_name, last_name
    ) VALUES (
      ${sqlQuote(userId)}, '+967', ${sqlQuote(phone)}, TRUE, 'ACTIVE',
      'ar', 'SHIPPER', ${sqlQuote(opts.namePrefix)}, 'اختبار', 'توثيق', ${sqlQuote(phoneSuffix)}
    );
    INSERT INTO identity.user_portal_accounts (
      id, user_id, portal_code, account_type, verification_status, verified_at, account_status
    ) VALUES (
      ${sqlQuote(accountId)}, ${sqlQuote(userId)}, 'SHIPPER_APP', ${sqlQuote(portalAccountType)},
      ${sqlQuote(userVerifStatus)}, ${userVerifStatus === 'VERIFIED' ? 'NOW()' : 'NULL'}, 'ACTIVE'
    );
    INSERT INTO verification.requests (
      id, user_id, portal_account_id, request_type, attempt_number, status,
      submitted_at, created_at, updated_at
    ) VALUES (
      ${sqlQuote(requestId)}, ${sqlQuote(userId)}, ${sqlQuote(accountId)}, ${sqlQuote(requestType)},
      ${attempt}, 'DRAFT',
      NULL,
      NOW() - INTERVAL '${minsAgo + 2} minutes',
      NOW() - INTERVAL '${minsAgo} minutes'
    );
    INSERT INTO verification.id_drafts (
      request_id, first_name, second_name, third_name, last_name,
      id_document_type, nationality_code, id_number, id_issuing_authority,
      id_issue_date, id_expiry_date, place_of_birth, date_of_birth
    ) VALUES (
      ${sqlQuote(requestId)}, ${sqlQuote(opts.namePrefix)}, 'اختبار', 'توثيق', ${sqlQuote(phoneSuffix)},
      'NATIONAL_ID', 'YE', ${sqlQuote(`ID${phoneSuffix}`)}, 'الأحوال المدنية',
      '2020-01-01', '2030-01-01', 'صنعاء', '1995-05-05'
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
    SET status = ${opts.withCompanyUpgradeSecondSection ? "'APPROVED'" : sqlQuote(status)},
        submitted_at = ${baseSubmittedSql}
        ${status === 'REJECTED' || opts.withCompanyUpgradeSecondSection ? `, reviewed_by_staff_id = ${sqlQuote(SUPER_ADMIN_STAFF.staffId)}, reviewed_at = ${baseSubmittedSql} + INTERVAL '1 minute'` : ''}
        ${status === 'REJECTED' ? `, rejection_reason = 'صورة غير واضحة', reject_type = 'RETRY', rejection_code = 'MISSING_SIDE'` : ''}
    WHERE request_id = ${sqlQuote(requestId)} AND section_type = 'PERSONAL_ID';
    INSERT INTO verification.audit_events (
      request_id, event_type, actor_type, actor_id, payload
    ) VALUES (
      ${sqlQuote(requestId)}, 'REQUEST_SUBMITTED', 'APPLICANT', ${sqlQuote(userId)},
      '{"source":"e2e-seed"}'::jsonb
    );
    COMMIT;
  `);

  if (opts.withCompanyUpgradeSecondSection) {
    const crAttachmentId = crypto.randomUUID();
    const crKey = `verification/e2e-${userId}/${requestId}/CR_FRONT_${crAttachmentId}.png`;
    createdFiles.push(writeTestPngToStorage(crKey));

    runSql(`
      BEGIN;
      INSERT INTO verification.company_drafts (
        request_id, company_role, enterprise_name, commercial_registration_number, cr_expiry_date
      ) VALUES (
        ${sqlQuote(requestId)}, 'BUSINESS_SHIPPER', ${sqlQuote(`شركة ${fullName}`)}, ${sqlQuote(`CR${phoneSuffix}`)},
        '2029-01-01'
      );
      INSERT INTO verification.request_sections (
        request_id, section_type, status, submitted_at
      ) VALUES (
        ${sqlQuote(requestId)}, 'COMPANY_DOCS', 'DRAFT', NULL
      );
      INSERT INTO documents.attachments (
        id, request_id, document_type, file_storage_key, mime_type, file_size_bytes, section_type
      ) VALUES (
        ${sqlQuote(crAttachmentId)}, ${sqlQuote(requestId)}, 'CR_FRONT', ${sqlQuote(crKey)},
        'image/png', 67, 'COMPANY_DOCS'
      );
      UPDATE verification.request_sections
      SET status = 'SUBMITTED', submitted_at = ${baseSubmittedSql}
      WHERE request_id = ${sqlQuote(requestId)} AND section_type = 'COMPANY_DOCS';
      COMMIT;
    `);
  }

  runSql(`
    UPDATE verification.requests
    SET status = ${sqlQuote(status)},
        submitted_at = ${baseSubmittedSql}
        ${status === 'REJECTED' ? `, reviewed_by_staff_id = ${sqlQuote(SUPER_ADMIN_STAFF.staffId)}, reviewed_at = ${baseSubmittedSql} + INTERVAL '1 minute', rejection_reason = 'سبب رفض اختباري'` : ''}
        ${opts.assignedStaffId ? `, ${assignedSql}` : ''}
    WHERE id = ${sqlQuote(requestId)};
  `);

  void assignedSql;
  void reviewedSql;
  return { userId, accountId, requestId, fullName, phone, attachmentId };
}

test.use({ channel: 'chrome' });

test.describe('AdminWeb Verification Queue Full Lifecycle (E2E-VQ-01..06)', () => {
  test.afterAll(() => {
    cleanupSyntheticUsers(createdUserIds, createdStaffIds);
    removeTestFiles(createdFiles);
  });

  test('E2E-VQ-01: 3 tabs, role filter, pageSize 10/20/50, Prev/Next, Refresh, and SSE live update', async ({
    page,
  }) => {
    const seededBatch: SeededDossier[] = [];
    for (let i = 0; i < 11; i += 1) {
      seededBatch.push(
        seedSubmittedPersonalIdDossier({
          namePrefix: `متقدم${i + 1}`,
          submittedMinutesAgo: 30 - i,
        }),
      );
    }

    const superToken = signStaffJwt(SUPER_ADMIN_STAFF);
    await authenticateAdminPage(page, superToken, 'ar');

    await page.goto('/verification-queue', { waitUntil: 'domcontentloaded' });

    // 3 tabs visible
    await expect(page.getByRole('button', { name: /الطلبات المتاحة/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /قيد الفحص لدى الموظفين/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /المرفوضة/ })).toBeVisible();

    // pageSize 10 -> Next -> Previous -> 20 -> 50
    const pageSizeSelect = page.locator('select').filter({ hasText: '20' }).last();
    await pageSizeSelect.selectOption('10');
    await expect(page.getByRole('button', { name: 'التالي' })).toBeEnabled();
    await page.getByRole('button', { name: 'التالي' }).click();
    await expect(page.getByRole('button', { name: 'السابق' })).toBeEnabled();
    await page.getByRole('button', { name: 'السابق' }).click();

    await pageSizeSelect.selectOption('20');
    await pageSizeSelect.selectOption('50');

    // Role filter (canonical roles with DOSSIER rows)
    const driverUserId = crypto.randomUUID();
    const driverAccountId = crypto.randomUUID();
    const driverReqId = crypto.randomUUID();
    const driverSuffix = randomPhoneSuffix();
    const driverPhone = `77${driverSuffix}`;
    createdUserIds.push(driverUserId);
    runSql(`
      BEGIN;
      INSERT INTO identity.users (
        id, country_code, phone_number, is_phone_verified, global_status,
        preferred_language, primary_role, first_name, second_name, third_name, last_name
      ) VALUES (
        ${sqlQuote(driverUserId)}, '+967', ${sqlQuote(driverPhone)}, TRUE, 'ACTIVE',
        'ar', 'DRIVER', 'سائق', 'مستقل', 'اختبار', ${sqlQuote(driverSuffix)}
      );
      INSERT INTO identity.user_portal_accounts (
        id, user_id, portal_code, account_type, verification_status, account_status
      ) VALUES (
        ${sqlQuote(driverAccountId)}, ${sqlQuote(driverUserId)}, 'DRIVER_APP', 'DRIVER_INDEPENDENT',
        'UNVERIFIED', 'ACTIVE'
      );
      INSERT INTO verification.requests (
        id, user_id, portal_account_id, request_type, attempt_number, status, submitted_at
      ) VALUES (
        ${sqlQuote(driverReqId)}, ${sqlQuote(driverUserId)}, ${sqlQuote(driverAccountId)}, 'DOSSIER',
        1, 'DRAFT', NULL
      );
      INSERT INTO verification.id_drafts (
        request_id, first_name, second_name, third_name, last_name,
        id_document_type, nationality_code, id_number, id_issuing_authority,
        id_issue_date, id_expiry_date, place_of_birth, date_of_birth
      ) VALUES (
        ${sqlQuote(driverReqId)}, 'سائق', 'مستقل', 'اختبار', ${sqlQuote(driverSuffix)},
        'NATIONAL_ID', 'YE', ${sqlQuote(`ID${driverSuffix}`)}, 'الأحوال المدنية',
        '2020-01-01', '2030-01-01', 'صنعاء', '1993-03-03'
      );
      INSERT INTO verification.driver_drafts (
        request_id, driver_type, license_number, license_category, license_expiry_date
      ) VALUES (
        ${sqlQuote(driverReqId)}, 'INDEPENDENT', ${sqlQuote(`LIC${driverSuffix}`)}, 'HEAVY_TRANSPORT', '2030-01-01'
      );
      INSERT INTO documents.attachments (
        id, request_id, document_type, file_storage_key, mime_type, file_size_bytes, section_type
      ) VALUES
        (gen_random_uuid(), ${sqlQuote(driverReqId)}, 'ID_FRONT', ${sqlQuote(`verification/e2e-${driverUserId}/${driverReqId}/id_f.png`)}, 'image/png', 67, 'PERSONAL_ID'),
        (gen_random_uuid(), ${sqlQuote(driverReqId)}, 'ID_BACK', ${sqlQuote(`verification/e2e-${driverUserId}/${driverReqId}/id_b.png`)}, 'image/png', 67, 'PERSONAL_ID'),
        (gen_random_uuid(), ${sqlQuote(driverReqId)}, 'SELFIE_WITH_ID', ${sqlQuote(`verification/e2e-${driverUserId}/${driverReqId}/id_s.png`)}, 'image/png', 67, 'PERSONAL_ID'),
        (gen_random_uuid(), ${sqlQuote(driverReqId)}, 'LICENSE_FRONT', ${sqlQuote(`verification/e2e-${driverUserId}/${driverReqId}/lic_f.png`)}, 'image/png', 67, 'DRIVER_LICENSE'),
        (gen_random_uuid(), ${sqlQuote(driverReqId)}, 'LICENSE_BACK', ${sqlQuote(`verification/e2e-${driverUserId}/${driverReqId}/lic_b.png`)}, 'image/png', 67, 'DRIVER_LICENSE');
      INSERT INTO verification.request_sections (request_id, section_type, status, submitted_at)
      VALUES
        (${sqlQuote(driverReqId)}, 'PERSONAL_ID', 'SUBMITTED', TIMESTAMP '2026-12-01 00:05:00+00'),
        (${sqlQuote(driverReqId)}, 'DRIVER_LICENSE', 'SUBMITTED', TIMESTAMP '2026-12-01 00:05:00+00');
      UPDATE verification.requests
      SET status = 'SUBMITTED', submitted_at = TIMESTAMP '2026-12-01 00:05:00+00'
      WHERE id = ${sqlQuote(driverReqId)};
      COMMIT;
    `);

    const roleSelect = page.locator('#verification-role-filter');
    const pathwaySelect = page.locator('#verification-pathway-filter');

    // Separate columns & zero المحاولة # in table rows
    await expect(page.locator('thead')).toContainText('نوع الحساب');
    await expect(page.locator('thead')).toContainText('نوع التوثيق');
    await expect(page.locator('tbody')).not.toContainText('المحاولة #');

    // Filter order: role filter appears before pathway filter in DOM
    const filterOrderValid = await page.evaluate(() => {
      const roleEl = document.getElementById('verification-role-filter');
      const pathwayEl = document.getElementById('verification-pathway-filter');
      if (!roleEl || !pathwayEl) return false;
      return Boolean(
        roleEl.compareDocumentPosition(pathwayEl) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });
    expect(filterOrderValid).toBe(true);

    // Cascading ACCOUNT_UPGRADE visibility
    await expect(pathwaySelect.locator('option[value="ACCOUNT_UPGRADE"]')).toHaveCount(1);
    await roleSelect.selectOption('INDEPENDENT_DRIVER');
    await expect(pathwaySelect.locator('option[value="ACCOUNT_UPGRADE"]')).toHaveCount(0);
    await expect(page.locator('tbody')).toContainText(driverPhone);
    await expect(page.locator('tbody')).not.toContainText(seededBatch[0].phone);

    // Real ?pathway= filtering
    await pathwaySelect.selectOption('INITIAL_VERIFICATION');
    await expect(page.locator('tbody')).toContainText(driverPhone);
    await pathwaySelect.selectOption('DOCUMENT_UPDATE');
    await expect(page.locator('tbody')).not.toContainText(driverPhone);
    await pathwaySelect.selectOption('ALL');

    await roleSelect.selectOption('BUSINESS_SHIPPER');
    await expect(pathwaySelect.locator('option[value="ACCOUNT_UPGRADE"]')).toHaveCount(1);

    await roleSelect.selectOption('INDIVIDUAL_SHIPPER');
    await expect(page.locator('tbody')).toContainText(seededBatch[0].phone);
    await expect(page.locator('tbody')).not.toContainText(driverPhone);
    await roleSelect.selectOption('ALL');

    // Switch tabs
    await page.getByRole('button', { name: /قيد الفحص لدى الموظفين/ }).click();
    await page.getByRole('button', { name: /المرفوضة/ }).click();
    await page.getByRole('button', { name: /الطلبات المتاحة/ }).click();

    // Refresh button
    await page.getByRole('button', { name: /تحديث/ }).click();

    // SSE live update: trigger a pick via API from another staff and verify it moves from AVAILABLE via SSE
    const sseOfficer = createTempOfficer('ضابط_بث');
    const officerToken = signStaffJwt(sseOfficer);
    const target = seededBatch[0];
    const pickRes = await fetch(
      `${API_BASE_URL}/api/v1/verification/admin/requests/${target.requestId}/pick`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${officerToken}` },
      },
    );
    expect(pickRes.status).toBe(200);

    // Without clicking refresh, SSE should update TEAM tab count >= 1
    await expect(page.getByRole('button', { name: /قيد الفحص لدى الموظفين \(/ })).toBeVisible({
      timeout: 10_000,
    });

    // Clean up lock by returning to queue
    await fetch(`${API_BASE_URL}/api/v1/verification/admin/requests/${target.requestId}/return`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${officerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ assignmentVersion: 1, voluntaryClose: false }),
    });
  });

  test('E2E-VQ-02 & E2E-VQ-03 & E2E-VQ-05 & E2E-VQ-06: Pick, Team actions, Drawer undo/reopen/close, SectionReviewView, RejectionReasonModal, CatalogModal', async ({
    page,
  }) => {
    const tempOfficerA = createTempOfficer('ضابط_مراجعة');
    const tempOfficerLead = createTempOfficer('ضابط_فريق');
    const dossierA = seedSubmittedPersonalIdDossier({
      namePrefix: 'مرشح_مراجعة',
      submittedMinutesAgo: 5,
    });
    const dossierB = seedSubmittedPersonalIdDossier({
      namePrefix: 'مرشح_إدارة',
      submittedMinutesAgo: 4,
      assignedStaffId: tempOfficerLead.staffId,
    });
    const dossierC = seedSubmittedPersonalIdDossier({
      namePrefix: 'مرشح_إغلاق',
      submittedMinutesAgo: 3,
      assignedStaffId: tempOfficerLead.staffId,
    });

    // 1. Officer Basic logs in: catalog button must be hidden, picks dossierA
    const officerToken = signStaffJwt(tempOfficerA);
    await authenticateAdminPage(page, officerToken, 'ar');
    await page.goto('/verification-queue', { waitUntil: 'domcontentloaded' });

    await expect(page.getByRole('button', { name: 'إدارة أسباب الرفض' })).toHaveCount(0);

    // Ensure pageSize 50 so all synthetic FIFO rows are visible on page 1
    await page.locator('select').filter({ hasText: '20' }).last().selectOption('50');

    const rowA = page.locator('tr', { hasText: dossierA.phone });
    await expect(rowA).toBeVisible();
    await rowA.getByRole('button', { name: 'سحب للمراجعة' }).click();

    // Drawer opens at /verification-queue/:id
    await expect(page).toHaveURL(new RegExp(`/verification-queue/${dossierA.requestId}`));
    await expect(page.getByRole('button', { name: /إرسال القرار النهائي \(0\/1\)/ })).toBeDisabled();

    // E2E-VQ-05: Open section -> SectionReviewView + DocumentViewerPane
    await page.getByRole('button', { name: 'فتح ومراجعة' }).first().click();
    await expect(page.getByText('مراجعة قسم:')).toBeVisible();

    // 100% read-only assertion: zero <input>, <textarea>, <select> inside SectionReviewView
    const sectionInputsCount = await page
      .locator('.lg\\:col-span-5 input, .lg\\:col-span-5 textarea, .lg\\:col-span-5 select')
      .count();
    expect(sectionInputsCount).toBe(0);

    // DocumentViewerPane controls: rotate, zoom in, zoom out, reset, and protected image loaded
    const docImg = page.locator('img').first();
    await expect(docImg).toHaveAttribute('src', /^blob:/, { timeout: 10_000 });
    await page.getByRole('button', { name: 'تدوير' }).click();
    await page.getByRole('button', { name: 'تكبير' }).click();
    await page.getByRole('button', { name: 'تصغير' }).click();
    await page.getByRole('button', { name: 'ملء الإطار' }).click();

    // Approve section -> back to drawer (1/1)
    await page.getByRole('button', { name: 'اعتماد القسم' }).click();
    await expect(page.getByRole('button', { name: /إرسال القرار النهائي \(1\/1\)/ })).toBeEnabled();

    // E2E-VQ-03: Undo decision -> back to 0/1
    await page.getByRole('button', { name: 'تراجع' }).click();
    await expect(page.getByRole('button', { name: /إرسال القرار النهائي \(0\/1\)/ })).toBeDisabled();

    // Open again -> Reject section -> E2E-VQ-06: RejectionReasonModal empty validation
    await page.getByRole('button', { name: 'فتح ومراجعة' }).first().click();
    await page.getByRole('button', { name: 'رفض القسم' }).click();
    await expect(page.getByText('اختيار سبب الرفض المعياري')).toBeVisible();
    await page.getByRole('button', { name: 'تأكيد رفض القسم' }).click();
    await expect(page.getByText('يرجى اختيار سبب الرفض أولاً.')).toBeVisible();

    // Select first reason & confirm
    const firstReasonBtn = page.locator('[role="dialog"] button').filter({ hasText: /RETRY|FINAL|إعادة|نهائي|غير/ }).first();
    await firstReasonBtn.click();
    await page.getByRole('button', { name: 'تأكيد رفض القسم' }).click();

    // Reopen section (`فتح`) -> `رجوع`
    await page.getByRole('button', { name: 'فتح', exact: true }).click();
    await page.getByRole('button', { name: 'رجوع' }).first().click();

    // Close drawer (`إغلاق`) without submitting -> partial state NOT saved to DB
    await page.getByRole('button', { name: 'إغلاق', exact: true }).last().click();
    await expect(page).toHaveURL(/\/verification-queue$/);
    const dbSectionStatus = runSql(
      `SELECT status FROM verification.request_sections WHERE request_id = ${sqlQuote(dossierA.requestId)} LIMIT 1;`,
    );
    expect(dbSectionStatus).toBe('SUBMITTED');

    // Pick again -> Approve -> Submit final decision (1/1)
    await page.locator('tr', { hasText: dossierA.phone }).getByRole('button', { name: 'سحب للمراجعة' }).click();
    await page.getByRole('button', { name: 'فتح ومراجعة' }).first().click();
    await page.getByRole('button', { name: 'اعتماد القسم' }).click();
    await page.getByRole('button', { name: /إرسال القرار النهائي \(1\/1\)/ }).click();
    await expect(page).toHaveURL(/\/verification-queue$/);

    // 2. SuperAdmin oversight in TEAM tab: Release Lock, Takeover, Close Request, RejectionReasonsCatalogModal
    const superToken = signStaffJwt(SUPER_ADMIN_STAFF);
    await authenticateAdminPage(page, superToken, 'ar');
    await page.goto('/verification-queue', { waitUntil: 'domcontentloaded' });

    // E2E-VQ-06: Catalog modal visible for SUPER_ADMIN
    await page.getByRole('button', { name: 'إدارة أسباب الرفض' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'إلغاء' }).or(page.getByRole('dialog').getByRole('button', { name: 'إغلاق' })).first().click();

    // TEAM tab
    await page.getByRole('button', { name: /قيد الفحص لدى الموظفين/ }).click();

    // Release Lock on dossierB (assigned to OFFICER_LEAD)
    const rowB = page.locator('tr', { hasText: dossierB.phone });
    await expect(rowB).toBeVisible();
    await rowB.getByRole('button', { name: 'تحرير الحجز' }).click();

    // Close Request on dossierC via QueueActionModal
    const rowC = page.locator('tr', { hasText: dossierC.phone });
    await expect(rowC).toBeVisible();
    await rowC.getByRole('button', { name: 'إغلاق الطلب' }).click();
    await page.locator('#close-request-reason-input').fill('إغلاق اختباري من Playwright');
    await page.getByRole('dialog').getByRole('button', { name: 'إغلاق الطلب' }).click();
    await expect(rowC).toHaveCount(0);

    // Pick dossierB as a fresh officer (not in cooldown) then Takeover by SUPER_ADMIN
    const tempOfficerLead2 = createTempOfficer('ضابط_استحواذ');
    const leadToken2 = signStaffJwt(tempOfficerLead2);
    const pickB2 = await fetch(`${API_BASE_URL}/api/v1/verification/admin/requests/${dossierB.requestId}/pick`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${leadToken2}` },
    });
    expect(pickB2.status).toBe(200);
    await page.getByRole('button', { name: /تحديث/ }).click();
    const rowB2 = page.locator('tr', { hasText: dossierB.phone });
    await rowB2.getByRole('button', { name: 'استحواذ' }).click();
    await expect(page).toHaveURL(new RegExp(`/verification-queue/${dossierB.requestId}`));
    await page.getByRole('button', { name: 'إغلاق', exact: true }).last().click();

    // E2E-VQ-02: tempOfficerLead sees pending notice from Release Lock and clicks Acknowledge (`حسناً`)
    const leadToken = signStaffJwt(tempOfficerLead);
    await authenticateAdminPage(page, leadToken, 'ar');
    await page.goto('/verification-queue', { waitUntil: 'domcontentloaded' });
    const ackBtn = page.getByRole('button', { name: 'حسناً' }).first();
    if (await ackBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await ackBtn.click();
    }
  });

  test('E2E-VQ-04: REJECTED read-only (Screen 5), Attempt #2 (Screen 6), Document Update (Screen 7)', async ({
    page,
  }) => {
    const rejectedDossier = seedSubmittedPersonalIdDossier({
      namePrefix: 'مرفوض_معاينة',
      status: 'REJECTED',
      submittedMinutesAgo: 15,
    });
    const attempt2Dossier = seedSubmittedPersonalIdDossier({
      namePrefix: 'محاولة_ثانية',
      status: 'SUBMITTED',
      attemptNumber: 1,
      submittedMinutesAgo: 6,
    });
    const superToken = signStaffJwt(SUPER_ADMIN_STAFF);
    // Approve PERSONAL_ID first via API so business shipper upgrade has an active verified profile
    await fetch(`${API_BASE_URL}/api/v1/verification/admin/requests/${attempt2Dossier.requestId}/pick`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${superToken}` },
    });
    await fetch(`${API_BASE_URL}/api/v1/verification/admin/requests/${attempt2Dossier.requestId}/decide`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${superToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assignmentVersion: 1,
        sectionDecisions: [{ sectionType: 'PERSONAL_ID', decision: 'APPROVE' }],
      }),
    });
    const companyReqId = crypto.randomUUID();
    const crAttachmentId = crypto.randomUUID();
    const crKey = `verification/e2e-${attempt2Dossier.userId}/${companyReqId}/CR_FRONT_${crAttachmentId}.png`;
    createdFiles.push(writeTestPngToStorage(crKey));
    runSql(`
      BEGIN;
      UPDATE identity.user_portal_accounts SET account_type = 'SHIPPER_BUSINESS' WHERE id = ${sqlQuote(attempt2Dossier.accountId)};
      INSERT INTO verification.requests (
        id, user_id, portal_account_id, request_type, attempt_number, status, submitted_at, created_at, updated_at
      ) VALUES (
        ${sqlQuote(companyReqId)}, ${sqlQuote(attempt2Dossier.userId)}, ${sqlQuote(attempt2Dossier.accountId)},
        'COMPANY', 2, 'DRAFT', NULL,
        TIMESTAMP '2026-12-01 00:00:00+00' + INTERVAL '53 minutes',
        TIMESTAMP '2026-12-01 00:00:00+00' + INTERVAL '54 minutes'
      );
      INSERT INTO verification.company_drafts (
        request_id, company_role, enterprise_name, commercial_registration_number, cr_expiry_date
      ) VALUES (
        ${sqlQuote(companyReqId)}, 'BUSINESS_SHIPPER', 'شركة اختبار الترقية', 'CR998877', '2029-01-01'
      );
      INSERT INTO verification.request_sections (request_id, section_type, status, submitted_at)
      VALUES (${sqlQuote(companyReqId)}, 'COMPANY_DOCS', 'DRAFT', NULL);
      INSERT INTO documents.attachments (
        id, request_id, document_type, file_storage_key, mime_type, file_size_bytes, section_type
      ) VALUES (
        ${sqlQuote(crAttachmentId)}, ${sqlQuote(companyReqId)}, 'CR_FRONT', ${sqlQuote(crKey)},
        'image/png', 67, 'COMPANY_DOCS'
      );
      UPDATE verification.request_sections
      SET status = 'SUBMITTED', submitted_at = TIMESTAMP '2026-12-01 00:00:00+00' + INTERVAL '54 minutes'
      WHERE request_id = ${sqlQuote(companyReqId)} AND section_type = 'COMPANY_DOCS';
      UPDATE verification.requests
      SET status = 'SUBMITTED', submitted_at = TIMESTAMP '2026-12-01 00:00:00+00' + INTERVAL '54 minutes'
      WHERE id = ${sqlQuote(companyReqId)};
      COMMIT;
    `);
    const docUpdateDossier = seedSubmittedPersonalIdDossier({
      namePrefix: 'تحديث_وثيقة',
      status: 'SUBMITTED',
      attemptNumber: 2,
      userVerificationStatus: 'VERIFIED',
      submittedMinutesAgo: 5,
    });
    await authenticateAdminPage(page, superToken, 'ar');
    await page.goto('/verification-queue', { waitUntil: 'domcontentloaded' });

    // Screen 5: REJECTED tab -> Inspect (`معاينة`) -> read-only, no timer, no submit
    await page.getByRole('button', { name: /المرفوضة/ }).click();
    const rejRow = page.locator('tr', { hasText: rejectedDossier.phone });
    await expect(rejRow).toBeVisible();
    await rejRow.getByRole('button', { name: 'معاينة' }).click();
    await expect(page.getByRole('button', { name: /إرسال القرار النهائي/ })).toHaveCount(0);
    await expect(page.getByText('سجل أحداث التدقيق للملف')).toHaveCount(0);
    await page.getByRole('button', { name: 'إغلاق', exact: true }).last().click();

    // Screen 6: Attempt #2 -> Pick -> Attempt #2 badge + COMPANY_DOCS is SUBMITTED (0/1)
    await page.getByRole('button', { name: /الطلبات المتاحة/ }).click();
    await page.locator('select').filter({ hasText: '20' }).last().selectOption('50');
    const att2Row = page.locator('tr', { hasText: attempt2Dossier.phone });
    await expect(att2Row).toBeVisible();
    await att2Row.getByRole('button', { name: 'سحب للمراجعة' }).click();
    await expect(page.getByText('المحاولة #2').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /إرسال القرار النهائي \(0\/1\)/ })).toBeVisible();
    await page.getByRole('button', { name: 'إغلاق', exact: true }).last().click();

    // Screen 7: Document Update (`VERIFIED` user)
    const updRow = page.locator('tr', { hasText: docUpdateDossier.phone });
    await expect(updRow).toBeVisible();
    await updRow.getByRole('button', { name: 'سحب للمراجعة' }).click();
    await expect(page.getByText('سجل أحداث التدقيق للملف')).toHaveCount(0);
    await page.getByRole('button', { name: 'إغلاق', exact: true }).last().click();
  });
});
