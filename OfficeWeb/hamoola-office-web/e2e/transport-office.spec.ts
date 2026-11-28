import { Buffer } from 'node:buffer';
import { test, expect } from '@playwright/test';

// Valid 1x1 PNG image buffer with magic bytes (\x89PNG\r\n\x1a\n)
const validPngBuffer = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

// Valid minimal PDF buffer with magic bytes (%PDF- ... %%EOF)
const validPdfBuffer = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/MediaBox[0 0 3 3]>>endobj\nxref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000052 00000 n \n0000000101 00000 n \ntrailer<</Size 4/Root 1 0 R>>\nstartxref\n149\n%%EOF\n',
  'utf-8'
);

test.describe('TransportOffice Registration, Verification & Clarification Journey', () => {
  const superAdminPhone = '+967770000001';
  const superAdminPassword = 'Hamoola@DevAdmin2026!';
  const apiBaseUrl = 'http://localhost:5223';

  test('Complete TransportOffice lifecycle: OTP registration, owner profile, document uploads, clarification resubmission, and post-approval dashboard', async ({
    page,
    request,
  }) => {
    page.on('console', msg => console.log('BROWSER CONSOLE:', msg.text()));
    // 0. Generate isolated test credentials
    const uniqueDigits = Math.floor(1000000 + Math.random() * 9000000).toString();
    const officePhone = `+96777${uniqueDigits}`;
    const ownerName = `فهد محمد السعيد ${uniqueDigits.slice(-4)}`;
    const officeName = `مؤسسة السعيد للنقل اللوجستي ${uniqueDigits.slice(-4)}`;
    const officePassword = 'Hamoola@Office2026!';
    const crNumber = `1010${uniqueDigits.slice(-6)}`;
    const transportLicenseNumber = `TR-${uniqueDigits}`;

    // -------------------------------------------------------------
    // STEP 1: Registration with OTP via Dev Endpoint
    // -------------------------------------------------------------
    await page.goto('/auth/register');
    await expect(page.getByText('تسجيل مكتب نقل جديد')).toBeVisible();

    // Fill Step 1 (INFO)
    await page.locator('input[placeholder="مثال: فهد محمد عبد الله"]').fill(ownerName);
    await page.locator('input[type="tel"]').fill(officePhone);
    await page.getByRole('button', { name: 'إرسال رمز التحقق' }).click();

    // Wait for Step 2 (OTP)
    await expect(page.getByText('رمز التحقق عبر الهاتف (OTP)')).toBeVisible();

    // Retrieve OTP from dev endpoint
    const otpResponse = await request.get(`${apiBaseUrl}/api/dev/otp/${encodeURIComponent(officePhone)}`);
    expect(otpResponse.ok()).toBeTruthy();
    const otpData = await otpResponse.json();
    const otpCode = otpData.code;
    expect(otpCode).toBeTruthy();

    // Fill OTP
    const otpInput = page.locator('input[placeholder="••••••"]');
    await otpInput.fill(otpCode);
    await page.getByRole('button', { name: 'تأكيد الرمز والمتابعة' }).click();

    // Wait for Step 3 (PASSWORD)
    await expect(page.getByText('تعيين كلمة المرور')).toBeVisible();

    await page.locator('input[placeholder="••••••••"]').first().fill(officePassword);
    await page.locator('input[placeholder="••••••••"]').last().fill(officePassword);
    await page.getByRole('button', { name: 'إنشاء الحساب وبدء التوثيق' }).click();

    // Handle initial untrusted browser device verification + primary device prompt (DEC-D1)
    const deviceOtpInput = page.locator('#reg-device-otp');
    await Promise.race([
      deviceOtpInput.waitFor({ state: 'visible', timeout: 15000 }),
      page.waitForURL(/.*\/onboarding\/(complete-profile|review-submit)/, { timeout: 15000 }),
    ]);

    if (await deviceOtpInput.isVisible()) {
      let devOtpCode = otpCode;
      for (let i = 0; i < 15; i++) {
        const devOtpRes = await request.get(`${apiBaseUrl}/api/dev/otp/${encodeURIComponent(officePhone)}`);
        if (devOtpRes.ok()) {
          const devOtpJson = await devOtpRes.json();
          if (devOtpJson.code && devOtpJson.code !== otpCode) {
            devOtpCode = devOtpJson.code;
            break;
          }
        }
        await page.waitForTimeout(300);
      }

      await deviceOtpInput.fill(devOtpCode);
      await page.getByRole('button', { name: 'تأكيد والمتابعة للتوثيق' }).click();

      const primaryDialog = page.getByRole('dialog');
      await Promise.race([
        primaryDialog.waitFor({ state: 'visible', timeout: 10000 }),
        page.waitForURL(/.*\/onboarding\/(complete-profile|review-submit)/, { timeout: 10000 }),
      ]).catch(() => {});

      if (await primaryDialog.isVisible()) {
        await page.getByRole('button', { name: 'تعيين كرئيسي' }).click();
      }
    }

    // Automatically logs in and routes to onboarding flow
    await page.waitForURL(/.*\/onboarding\/(complete-profile|review-submit)/, { timeout: 15000 });

    // If redirected to review-submit because profileCompleted was initially flagged, click edit to fill initial profile
    if (page.url().includes('/onboarding/review-submit')) {
      await page.getByRole('button', { name: 'تعديل البيانات' }).click();
      await page.waitForURL('**/onboarding/complete-profile', { timeout: 15000 });
    }

    await expect(page.getByText('توثيق مكتب النقل')).toBeVisible();

    // -------------------------------------------------------------
    // STEP 2: Fill Multi-step Profile Wizard and Upload Documents
    // -------------------------------------------------------------
    // Step 1: Owner Identity
    await page.locator('#owner-fullname').fill(ownerName);
    await page.locator('#owner-nationality').fill('يمني');
    await page.locator('#owner-doc-number').fill(`010${uniqueDigits.slice(-7)}`);
    await page.locator('#owner-issuing-authority').fill('مصلحة الأحوال المدنية صنعاء');

    // Upload Owner Documents
    await page.locator('[data-testid="file-input-PersonalPhoto"]').setInputFiles({
      name: 'personal-photo.png',
      mimeType: 'image/png',
      buffer: validPngBuffer,
    });
    await expect(page.locator('[data-testid="uploaded-PersonalPhoto"]')).toBeVisible({ timeout: 10000 });

    await page.locator('[data-testid="file-input-IdentityFront"]').setInputFiles({
      name: 'id-front.png',
      mimeType: 'image/png',
      buffer: validPngBuffer,
    });
    await expect(page.locator('[data-testid="uploaded-IdentityFront"]')).toBeVisible({ timeout: 10000 });

    await page.locator('[data-testid="file-input-IdentityBack"]').setInputFiles({
      name: 'id-back.png',
      mimeType: 'image/png',
      buffer: validPngBuffer,
    });
    await expect(page.locator('[data-testid="uploaded-IdentityBack"]')).toBeVisible({ timeout: 10000 });

    // Advance to Step 2
    await page.getByRole('button', { name: 'التالي' }).click();

    // Step 2: Office & Commercial Registry
    await page.locator('#office-name').fill(officeName);
    await page.locator('#cr-number').fill(crNumber);
    await page.locator('#business-activity').fill('نقل البضائع والمهمات البرية');
    await page.locator('#issuing-office').fill('وزارة الصناعة والتجارة');
    await page.locator('#cr-issue-date').fill('2024-01-15');
    await page.locator('#registered-address').fill('صنعاء - شارع الستين الجنوبي');

    // Upload CR Document
    await page.locator('[data-testid="file-input-CommercialRegistryPdf"]').setInputFiles({
      name: 'commercial-registry.pdf',
      mimeType: 'application/pdf',
      buffer: validPdfBuffer,
    });
    await expect(page.locator('[data-testid="uploaded-CommercialRegistryPdf"]')).toBeVisible({ timeout: 10000 });

    // Advance to Step 3
    await page.getByRole('button', { name: 'التالي' }).click();

    // Step 3: Transport License
    await page.locator('#transport-license-number').fill(transportLicenseNumber);
    await page.locator('#transport-license-expiry').fill('2027-12-31');

    // Upload Transport License Document
    await page.locator('[data-testid="file-input-TransportLicenseDocument"]').setInputFiles({
      name: 'transport-license.pdf',
      mimeType: 'application/pdf',
      buffer: validPdfBuffer,
    });
    await expect(page.locator('[data-testid="uploaded-TransportLicenseDocument"]')).toBeVisible({ timeout: 10000 });

    // Save and continue to Review
    await page.getByRole('button', { name: 'حفظ والمتابعة للمراجعة' }).click();

    // -------------------------------------------------------------
    // STEP 3: Review and Submit Verification
    // -------------------------------------------------------------
    await page.waitForURL('**/onboarding/review-submit', { timeout: 15000 });
    await expect(page.getByText('مراجعة بيانات التوثيق')).toBeVisible();
    await expect(page.getByText('جميع المتطلبات مكتملة')).toBeVisible();

    const submitBtn = page.getByRole('button', { name: 'إرسال طلب التوثيق للمراجعة' });
    await expect(submitBtn).toBeEnabled();
    await submitBtn.click();

    // -------------------------------------------------------------
    // STEP 4: Verify Transition to PendingVerificationPage
    // -------------------------------------------------------------
    await page.waitForURL('**/verification/pending', { timeout: 15000 });
    await expect(page.getByText('طلب توثيق مكتب النقل قيد المراجعة')).toBeVisible();
    await expect(page.getByText('قيد المراجعة والتدقيق')).toBeVisible();

    // -------------------------------------------------------------
    // STEP 5: Reviewer Role Setup & Clarification Request Flow
    // -------------------------------------------------------------
    // 5.1 Login as SuperAdmin to provision VerificationReviewer
    const superAdminLoginRes = await request.post(`${apiBaseUrl}/api/identity/auth/admin/login`, {
      data: {
        phoneNumber: superAdminPhone,
        password: superAdminPassword,
      },
    });
    expect(superAdminLoginRes.ok()).toBeTruthy();
    const superAdminLoginData = await superAdminLoginRes.json();
    const superAdminToken = superAdminLoginData.data.accessToken;

    // 5.2 Provision a VerificationReviewer employee
    const reviewerPhone = `+96777${Math.floor(1000000 + Math.random() * 9000000)}`;
    const reviewerPassword = 'Hamoola@Reviewer2026!';
    const createReviewerRes = await request.post(`${apiBaseUrl}/api/administration/employees`, {
      headers: {
        Authorization: `Bearer ${superAdminToken}`,
        'Content-Type': 'application/json',
      },
      data: {
        phoneNumber: reviewerPhone,
        fullName: 'مراجع تدقيق واعتماد مكاتب النقل',
        role: 'VerificationReviewer',
        initialPassword: reviewerPassword,
      },
    });
    expect(createReviewerRes.ok()).toBeTruthy();

    // 5.3 Reviewer Login to get token with VerificationReviewer policy
    const reviewerLoginRes = await request.post(`${apiBaseUrl}/api/identity/auth/admin/login`, {
      data: {
        phoneNumber: reviewerPhone,
        password: reviewerPassword,
      },
    });
    expect(reviewerLoginRes.ok()).toBeTruthy();
    const reviewerLoginData = await reviewerLoginRes.json();
    const reviewerToken = reviewerLoginData.data.accessToken;

    // 5.4 Locate the submitted case in the Review Queue
    const queueRes = await request.get(`${apiBaseUrl}/api/user-management/verifications/review-queue`, {
      headers: {
        Authorization: `Bearer ${reviewerToken}`,
      },
    });
    expect(queueRes.ok()).toBeTruthy();
    const queueData = await queueRes.json();
    const items = queueData.data.items || queueData.data.Items || [];
    const submittedCase = items.find(
      (item: { fullName?: string; FullName?: string; profileType?: string; ProfileType?: string }) => {
        const itemFullName = item.fullName || item.FullName;
        return itemFullName === ownerName;
      }
    );
    expect(submittedCase).toBeTruthy();
    const verificationId = submittedCase.verificationId || submittedCase.VerificationId;

    // 5.5 Reviewer requests clarification with specific public notes
    const clarificationNotes = 'يرجى توضيح وتحديث العنوان التفصيلي للمقر الرئيسي لمكتب النقل مع رقم المبنى.';
    const requestClarificationRes = await request.post(
      `${apiBaseUrl}/api/user-management/verifications/${verificationId}/request-clarification`,
      {
        headers: {
          Authorization: `Bearer ${reviewerToken}`,
          'Content-Type': 'application/json',
        },
        data: {
          publicNotes: clarificationNotes,
          internalReason: 'العنوان المسجل مختصر ويحتاج تفصيل دقيق.',
        },
      }
    );
    expect(requestClarificationRes.ok()).toBeTruthy();

    // -------------------------------------------------------------
    // STEP 6: TransportOffice Sees ClarificationPage, Updates & Resubmits
    // -------------------------------------------------------------
    // Office refreshes status
    await page.getByRole('button', { name: 'تحديث الحالة' }).click();

    // Routed to ClarificationPage
    await page.waitForURL('**/verification/clarification', { timeout: 15000 });
    await expect(page.getByText('يرجى تحديث البيانات المطلوبة')).toBeVisible();
    await expect(page.getByText(clarificationNotes)).toBeVisible();

    // Click edit to correct missing/requested data
    await page.getByRole('button', { name: 'تعديل البيانات والمرفقات' }).click();
    await page.waitForURL('**/onboarding/complete-profile*', { timeout: 15000 });

    // Switch to Step 2 (Commercial Registry) and update registered address
    await page.getByRole('button', { name: /السجل التجاري/ }).click();
    const updatedAddress = 'صنعاء - شارع الستين الجنوبي - عمارة الأمل الدور 2 مكتب رقم 8';
    await page.locator('#registered-address').fill(updatedAddress);

    // Switch to Step 3 and Save and continue to Review
    await page.getByRole('button', { name: /ترخيص النقل/ }).click();
    await page.getByRole('button', { name: 'حفظ والمتابعة للمراجعة' }).click();
    await page.waitForURL('**/onboarding/review-submit', { timeout: 15000 });

    // Verify updated address appears in summary
    await expect(page.getByText(updatedAddress)).toBeVisible();

    // Resubmit verification request
    await page.getByRole('button', { name: 'إرسال طلب التوثيق للمراجعة' }).click();
    await page.waitForURL('**/verification/pending', { timeout: 15000 });
    await expect(page.getByText('طلب توثيق مكتب النقل قيد المراجعة')).toBeVisible();

    // -------------------------------------------------------------
    // STEP 7: Reviewer Approves and TransportOffice Accesses Dashboard
    // -------------------------------------------------------------
    // Reviewer approves the updated submission
    const approveRes = await request.post(
      `${apiBaseUrl}/api/user-management/verifications/${verificationId}/approve`,
      {
        headers: {
          Authorization: `Bearer ${reviewerToken}`,
        },
      }
    );
    expect(approveRes.ok()).toBeTruthy();

    // Office refreshes status
    await page.getByRole('button', { name: 'تحديث الحالة' }).click();

    // Transition to Home Dashboard (Primary landing inside AppShell) and verify Settings -> Verification tab
    await page.waitForURL((url) => url.pathname === '/' || url.pathname === '/orders' || url.pathname === '/settings', { timeout: 15000 });
    await page.locator('a[href="/settings"]').click();
    await page.waitForURL('**/settings*', { timeout: 15000 });
    await page.getByRole('tab', { name: 'المنشأة والتوثيق' }).click();
    await expect(page.getByText('مكتب نقل معتمد وموثق رسمياً')).toBeVisible();
    await expect(page.getByText('مفعل ونشط')).toBeVisible();
    await expect(page.getByText(officeName).first()).toBeVisible();
    await expect(page.getByText(crNumber).first()).toBeVisible();
    await expect(page.getByText(transportLicenseNumber).first()).toBeVisible();

    // -------------------------------------------------------------
    // STEP 8: Session Persistence & Re-Login Verification
    // -------------------------------------------------------------
    // Click logout in PortalHeader
    await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
    await page.waitForURL('**/auth/login', { timeout: 15000 });
    await expect(page.locator('input[type="tel"]')).toBeVisible();

    await page.locator('input[type="tel"]').fill(officePhone);
    await page.locator('input[type="password"]').fill(officePassword);
    await page.getByRole('button', { name: 'تسجيل الدخول' }).click();

    // Redirects to Home Dashboard landing page immediately since status is Approved
    await page.waitForURL((url) => url.pathname === '/', { timeout: 15000 });
    await expect(page.getByText('موثق ومعتمد').first()).toBeVisible();
  });
});
