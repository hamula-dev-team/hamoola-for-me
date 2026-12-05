import { test, expect } from '@playwright/test';

const CASE_ID = '11111111-1111-1111-1111-111111111111';
const CLAIM_ID = '22222222-2222-2222-2222-222222222222';
const DOC_LICENSE_ID = '33333333-3333-3333-3333-333333333331';
const DOC_VEHICLE_ID = '33333333-3333-3333-3333-333333333332';
// Valid 3-part JWT payload: {"sub":"admin-1","sid":"sess-1","role":["VerificationReviewer"],"exp":9999999999}
const MOCK_JWT_TOKEN =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhZG1pbi0xIiwic2lkIjoic2Vzcy0xIiwicm9sZSI6WyJWZXJpZmljYXRpb25SZXZpZXdlciJdLCJleHAiOjk5OTk5OTk5OTl9.mock-signature';

const MOCK_QUEUE_ITEM = {
  caseId: CASE_ID,
  verificationRequestId: '44444444-4444-4444-4444-444444444444',
  userId: '55555555-5555-5555-5555-555555555555',
  userProfileId: '66666666-6666-6666-6666-666666666666',
  snapshotId: '77777777-7777-7777-7777-777777777777',
  accountType: 'Driver',
  submissionNumber: 1,
  fullName: 'خالد السائق التجريبي',
  phoneNumber: '+967771112233',
  status: 'Open',
  activeClaimId: null,
  activeReviewerName: null,
  claimExpiresAtUtc: null,
  isClaimActive: false,
  isResubmission: false,
  submittedAtUtc: '2026-12-01T10:00:00Z',
  createdAtUtc: '2026-12-01T10:00:00Z',
  draftSubjectType: 'DriverLicense',
};

const MOCK_CASE_DETAIL = {
  caseId: CASE_ID,
  verificationRequestId: MOCK_QUEUE_ITEM.verificationRequestId,
  userId: MOCK_QUEUE_ITEM.userId,
  userProfileId: MOCK_QUEUE_ITEM.userProfileId,
  snapshotId: MOCK_QUEUE_ITEM.snapshotId,
  accountType: 'Driver',
  submissionNumber: 1,
  fullName: 'خالد السائق التجريبي',
  phoneNumber: '+967771112233',
  status: 'Claimed',
  activeClaimId: CLAIM_ID,
  activeReviewerName: 'مراجع النظام',
  claimExpiresAtUtc: '2026-12-01T10:30:00Z',
  isClaimActive: true,
  isResubmission: false,
  submittedAtUtc: '2026-12-01T10:00:00Z',
  createdAtUtc: '2026-12-01T10:00:00Z',
  lastReopenedAtUtc: null,
  reopenCount: 0,
  draftSubjectType: 'DriverLicense',
  snapshot: {
    snapshotId: MOCK_QUEUE_ITEM.snapshotId,
    userProfileId: MOCK_QUEUE_ITEM.userProfileId,
    submissionNumber: 1,
    accountType: 'Driver',
    snapshotDataPayload: JSON.stringify({
      fullName: 'خالد السائق التجريبي',
      identityData: { documentNumber: '0101010101', birthPlace: 'صنعاء' },
      driverLicenseData: { licenseNumber: 'DL-9988', licenseType: 'ثقيل' },
      vehicleData: {
        vehicleType: 'شاحنة قاطرة',
        maximumCapacityKg: 25000,
        unit: { plateNumber: 'أ ب ج 1234' },
      },
    }),
    snapshotSha256: 'abc123',
    capturedAtUtc: '2026-12-01T10:00:00Z',
    documents: [],
  },
  documentAudits: [
    {
      documentId: DOC_LICENSE_ID,
      documentType: 'LicenseFrontImage',
      fileName: 'license-front.jpg',
      mimeType: 'image/jpeg',
      fileSizeBytes: 102400,
      sha256Hash: 'hash1',
      expiryDate: '2028-01-01',
      auditStatus: 'PendingReview',
      reasonCode: null,
      reviewerNotes: null,
      auditedAtUtc: null,
      auditedByReviewerId: null,
    },
    {
      documentId: DOC_VEHICLE_ID,
      documentType: 'VehicleFrontImage',
      fileName: 'vehicle-front.jpg',
      mimeType: 'image/jpeg',
      fileSizeBytes: 204800,
      sha256Hash: 'hash2',
      expiryDate: null,
      auditStatus: 'PendingReview',
      reasonCode: null,
      reviewerNotes: null,
      auditedAtUtc: null,
      auditedByReviewerId: null,
    },
  ],
};

test.describe('Verification Cases Alignment Flow (Mocked API)', () => {
  test('loads queue, claims case with X-Claim-Id, reviews document, approves, and rejects with zero legacy calls', async ({
    page,
  }) => {
    const legacyCalls: string[] = [];
    const seenClaimHeaders: Record<string, string | undefined> = {};

    await page.addInitScript((token) => {
      localStorage.setItem('hamoola_admin_access_token', token);
      localStorage.setItem('hamoola_admin_refresh_token', 'mock-refresh-token');
    }, MOCK_JWT_TOKEN);

    await page.route('**/api/**', async (route) => {
      const req = route.request();
      const url = req.url();
      if (req.resourceType() === 'script' || url.includes('/src/')) {
        return route.continue();
      }
      const method = req.method();
      const headers = req.headers();

      if (url.includes('/api/user-management/verifications')) {
        legacyCalls.push(`${method} ${url}`);
      }

      if (url.endsWith('/api/identity/auth/me')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            succeeded: true,
            message: 'OK',
            data: {
              id: 'admin-1',
              fullName: 'مراجع النظام',
              phoneNumber: '+967770000002',
              roles: ['VerificationReviewer'],
            },
            errors: [],
          }),
        });
      }

      if (url.includes('/api/administration/verification-queue')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            succeeded: true,
            message: 'OK',
            data: { items: [MOCK_QUEUE_ITEM], page: 1, pageSize: 20, totalCount: 1 },
            errors: [],
          }),
        });
      }

      if (url.endsWith(`/api/administration/verification-cases/${CASE_ID}/claim`) && method === 'POST') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            succeeded: true,
            message: 'OK',
            data: {
              claimId: CLAIM_ID,
              caseId: CASE_ID,
              reviewerId: 'admin-1',
              reviewerName: 'مراجع النظام',
              claimedAtUtc: '2026-12-01T10:00:00Z',
              expiresAtUtc: '2026-12-01T10:30:00Z',
              ttlSecondsRemaining: 1800,
              status: 'Active',
            },
            errors: [],
          }),
        });
      }

      if (url.endsWith(`/api/administration/verification-cases/${CASE_ID}`) && method === 'GET') {
        seenClaimHeaders.details = headers['x-claim-id'];
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            succeeded: true,
            message: 'OK',
            data: MOCK_CASE_DETAIL,
            errors: [],
          }),
        });
      }

      if (url.includes('/documents/') && url.endsWith('/review') && method === 'PUT') {
        seenClaimHeaders.review = headers['x-claim-id'];
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            succeeded: true,
            message: 'OK',
            data: {
              id: 'audit-1',
              caseId: CASE_ID,
              documentId: DOC_LICENSE_ID,
              reviewerId: 'admin-1',
              status: 'Accepted',
              reasonCode: null,
              reviewerNotes: null,
              auditedAtUtc: '2026-12-01T10:05:00Z',
            },
            errors: [],
          }),
        });
      }

      if (url.endsWith(`/api/administration/verification-cases/${CASE_ID}/decisions/approve`) && method === 'POST') {
        seenClaimHeaders.approve = headers['x-claim-id'];
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            succeeded: true,
            message: 'OK',
            data: {
              decisionId: 'dec-1',
              caseId: CASE_ID,
              decisionType: 'IdentityApproved',
              processingStatus: 'Completed',
              decidedAtUtc: '2026-12-01T10:06:00Z',
              reviewNotes: 'تمت المطابقة',
              rejectionReasons: [],
            },
            errors: [],
          }),
        });
      }

      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ succeeded: true, message: 'OK', data: {}, errors: [] }),
      });
    });

    await page.goto('/verifications');
    await expect(page.getByText('خالد السائق التجريبي').first()).toBeVisible();
    await expect(page.getByText('سائق شاحنة').first()).toBeVisible();

    await page.getByRole('button', { name: 'استلام ومراجعة' }).first().click();
    await page.waitForURL(`**/verifications/${CASE_ID}`);

    await expect(page.getByText('الحالة مستلمة بواسطتك')).toBeVisible();
    await expect(page.getByText('0101010101')).toBeVisible();
    await expect(page.getByText('رخصة القيادة — الوجه الأمامي')).toBeVisible();
    await expect(page.getByText('المركبة — صورة أمامية')).toBeVisible();

    expect(seenClaimHeaders.details).toBe(CLAIM_ID);

    // Review document
    await page.getByRole('button', { name: 'قبول' }).first().click();
    await expect(page.getByText('تم حفظ تقييم المستند بنجاح.')).toBeVisible();
    expect(seenClaimHeaders.review).toBe(CLAIM_ID);

    // Approve case
    await page.getByRole('button', { name: 'اعتماد الحالة' }).click();
    await page.getByRole('button', { name: 'تأكيد الاعتماد النهائي' }).click();
    await expect(page.getByText('اعتماد التوثيق')).toBeVisible();
    expect(seenClaimHeaders.approve).toBe(CLAIM_ID);
    expect(legacyCalls).toEqual([]);
  });

  test('rejects a case with structured RejectionReasons and X-Claim-Id header', async ({
    page,
  }) => {
    let rejectClaimHeader: string | undefined;
    let rejectPayload: { notes?: string; rejectionReasons?: unknown[] } | null = null;

    await page.addInitScript((token) => {
      localStorage.setItem('hamoola_admin_access_token', token);
      localStorage.setItem('hamoola_admin_refresh_token', 'mock-refresh-token');
    }, MOCK_JWT_TOKEN);

    await page.route('**/api/**', async (route) => {
      const req = route.request();
      const url = req.url();
      if (req.resourceType() === 'script' || url.includes('/src/')) {
        return route.continue();
      }
      const method = req.method();
      const headers = req.headers();

      if (url.endsWith('/api/identity/auth/me')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            succeeded: true,
            message: 'OK',
            data: {
              id: 'admin-1',
              fullName: 'مراجع النظام',
              phoneNumber: '+967770000002',
              roles: ['VerificationReviewer'],
            },
            errors: [],
          }),
        });
      }

      if (url.endsWith(`/api/administration/verification-cases/${CASE_ID}/claim`) && method === 'POST') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            succeeded: true,
            message: 'OK',
            data: {
              claimId: CLAIM_ID,
              caseId: CASE_ID,
              reviewerId: 'admin-1',
              reviewerName: 'مراجع النظام',
              claimedAtUtc: '2026-12-01T10:00:00Z',
              expiresAtUtc: '2026-12-01T10:30:00Z',
              ttlSecondsRemaining: 1800,
              status: 'Active',
            },
            errors: [],
          }),
        });
      }

      if (url.endsWith(`/api/administration/verification-cases/${CASE_ID}`) && method === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            succeeded: true,
            message: 'OK',
            data: MOCK_CASE_DETAIL,
            errors: [],
          }),
        });
      }

      if (url.endsWith(`/api/administration/verification-cases/${CASE_ID}/decisions/reject`) && method === 'POST') {
        rejectClaimHeader = headers['x-claim-id'];
        rejectPayload = req.postDataJSON();
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            succeeded: true,
            message: 'OK',
            data: {
              decisionId: 'dec-2',
              caseId: CASE_ID,
              decisionType: 'IdentityRejected',
              processingStatus: 'Completed',
              decidedAtUtc: '2026-12-01T10:07:00Z',
              reviewNotes: 'يرجى إعادة رفع الرخصة',
              rejectionReasons: [
                {
                  targetType: 'Document',
                  targetIdentifier: DOC_LICENSE_ID,
                  reasonCode: 'BLURRY_IMAGE',
                  description: 'صورة الرخصة غير واضحة',
                  requiresReplacement: true,
                },
              ],
            },
            errors: [],
          }),
        });
      }

      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ succeeded: true, message: 'OK', data: {}, errors: [] }),
      });
    });

    await page.goto(`/verifications/${CASE_ID}`);
    await expect(page.getByRole('button', { name: 'رفض الحالة' })).toBeVisible();
    await page.getByRole('button', { name: 'رفض الحالة' }).click();

    await page
      .getByPlaceholder('مثال: صورة الهوية الوطنية غير واضحة ومقصوصة من الأطراف، يرجى إعادة تصويرها بوضوح.')
      .fill('صورة الرخصة غير واضحة');
    await page.getByRole('button', { name: 'تأكيد الرفض وإرسال الأسباب' }).click();

    await expect(page.getByText('رفض التوثيق وإعادة الفتح')).toBeVisible();
    expect(rejectClaimHeader).toBe(CLAIM_ID);
    expect(rejectPayload?.rejectionReasons?.length).toBe(1);
  });

  test('displays 409 conflict cleanly when another reviewer already claimed the case', async ({
    page,
  }) => {
    await page.addInitScript((token) => {
      localStorage.setItem('hamoola_admin_access_token', token);
      localStorage.setItem('hamoola_admin_refresh_token', 'mock-refresh-token');
    }, MOCK_JWT_TOKEN);

    await page.route('**/api/**', async (route) => {
      const req = route.request();
      const url = req.url();
      if (req.resourceType() === 'script' || url.includes('/src/')) {
        return route.continue();
      }
      if (url.endsWith('/api/identity/auth/me')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            succeeded: true,
            message: 'OK',
            data: {
              id: 'admin-1',
              fullName: 'مراجع النظام',
              phoneNumber: '+967770000002',
              roles: ['VerificationReviewer'],
            },
            errors: [],
          }),
        });
      }
      if (url.endsWith(`/api/administration/verification-cases/${CASE_ID}/claim`)) {
        return route.fulfill({
          status: 409,
          contentType: 'application/json',
          body: JSON.stringify({
            succeeded: false,
            message: "Case is already claimed by reviewer 'OtherReviewer'.",
            errors: [],
          }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ succeeded: true, message: 'OK', data: {}, errors: [] }),
      });
    });

    await page.goto(`/verifications/${CASE_ID}`);
    await expect(page.getByText('تعذر استلام الحالة (تعارض أو حالة مغلقة)')).toBeVisible();
    await expect(page.getByText("Case is already claimed by reviewer 'OtherReviewer'.")).toBeVisible();
  });
});
