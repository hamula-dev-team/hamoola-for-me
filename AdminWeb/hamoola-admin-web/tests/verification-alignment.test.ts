import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

// Resolve extensionless TypeScript imports for Node's native ESM runner
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      !path.extname(specifier) &&
      context.parentURL
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const tsPath = path.resolve(parentDir, `${specifier}.ts`);
      if (fs.existsSync(tsPath)) {
        return nextResolve(`${specifier}.ts`, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

// Mock browser globals before importing apiClient / verificationService
const storageMap = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => storageMap.get(key) ?? null,
  setItem: (key: string, val: string) => storageMap.set(key, String(val)),
  removeItem: (key: string) => storageMap.delete(key),
  clear: () => storageMap.clear(),
};

Object.defineProperty(globalThis, 'localStorage', {
  value: localStorageMock,
  configurable: true,
});
Object.defineProperty(globalThis, 'sessionStorage', {
  value: localStorageMock,
  configurable: true,
});
Object.defineProperty(globalThis, 'window', {
  value: {
    dispatchEvent: () => true,
  },
  configurable: true,
});

const { API_ENDPOINTS } = await import('../src/core/api/endpoints.ts');
const { ApiError } = await import('../src/core/api/apiClient.ts');
const { verificationService } = await import('../src/features/verification/services/verificationService.ts');
const {
  getAccountTypeLabel,
  getCaseStatusInfo,
  getDocumentAuditStatusInfo,
  getDocumentTypeLabel,
  parseSnapshotPayload,
} = await import('../src/features/verification/components/verificationUtils.ts');

interface CapturedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

describe('Verification Cases API Endpoints & Service Alignment', () => {
  const originalFetch = globalThis.fetch;
  const originalCreateObjectURL = URL.createObjectURL;
  let capturedCalls: CapturedCall[] = [];
  let nextResponse: { status: number; body: unknown; contentType?: string } = {
    status: 200,
    body: { succeeded: true, message: 'OK', data: {}, errors: [] },
  };

  beforeEach(() => {
    capturedCalls = [];
    storageMap.clear();
    storageMap.set('hamoola_admin_access_token', 'test-jwt-token');
    URL.createObjectURL = () => 'blob:mock-url';
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const headersObj: Record<string, string> = {};
      if (init?.headers) {
        const h = new Headers(init.headers);
        h.forEach((v, k) => {
          headersObj[k.toLowerCase()] = v;
        });
      }
      capturedCalls.push({
        url: String(input),
        method: init?.method || 'GET',
        headers: headersObj,
        body: typeof init?.body === 'string' ? init.body : undefined,
      });

      const ct = nextResponse.contentType ?? 'application/json';
      if (ct === 'application/json') {
        return new Response(JSON.stringify(nextResponse.body), {
          status: nextResponse.status,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(new Blob(['mock-binary']), {
        status: nextResponse.status,
        headers: { 'content-type': ct },
      });
    }) as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    URL.createObjectURL = originalCreateObjectURL;
  });

  it('defines official /api/administration/verification-* endpoints and no legacy routes', () => {
    assert.equal(API_ENDPOINTS.VERIFICATION_QUEUE, '/api/administration/verification-queue');
    assert.equal(
      API_ENDPOINTS.VERIFICATION_CASES.CLAIM('case-1'),
      '/api/administration/verification-cases/case-1/claim'
    );
    assert.equal(
      API_ENDPOINTS.VERIFICATION_CASES.RENEW_CLAIM('case-1', 'claim-1'),
      '/api/administration/verification-cases/case-1/claims/claim-1/renew'
    );
    assert.equal(
      API_ENDPOINTS.VERIFICATION_CASES.RELEASE_CLAIM('case-1', 'claim-1'),
      '/api/administration/verification-cases/case-1/claims/claim-1/release'
    );
    assert.equal(
      API_ENDPOINTS.VERIFICATION_CASES.DETAILS('case-1'),
      '/api/administration/verification-cases/case-1'
    );
    assert.equal(
      API_ENDPOINTS.VERIFICATION_CASES.DOCUMENT_PREVIEW('case-1', 'doc-1'),
      '/api/administration/verification-cases/case-1/documents/doc-1/preview'
    );
    assert.equal(
      API_ENDPOINTS.VERIFICATION_CASES.DOCUMENT_REVIEW('case-1', 'doc-1'),
      '/api/administration/verification-cases/case-1/documents/doc-1/review'
    );
    assert.equal(
      API_ENDPOINTS.VERIFICATION_CASES.APPROVE('case-1'),
      '/api/administration/verification-cases/case-1/decisions/approve'
    );
    assert.equal(
      API_ENDPOINTS.VERIFICATION_CASES.REJECT('case-1'),
      '/api/administration/verification-cases/case-1/decisions/reject'
    );
    assert.equal('VERIFICATIONS' in API_ENDPOINTS, false);
  });

  it('loads verification queue with official query parameters', async () => {
    nextResponse = {
      status: 200,
      body: {
        succeeded: true,
        message: 'OK',
        data: { items: [], page: 1, pageSize: 20, totalCount: 0 },
        errors: [],
      },
    };

    await verificationService.getReviewQueue({
      page: 2,
      pageSize: 15,
      accountType: 'IndividualMerchant',
      status: 'Open',
      searchTerm: 'أحمد',
    });

    assert.equal(capturedCalls.length, 1);
    const call = capturedCalls[0];
    assert.equal(call.method, 'GET');
    assert.ok(call.url.startsWith('/api/administration/verification-queue?'));
    const qs = new URLSearchParams(call.url.split('?')[1]);
    assert.equal(qs.get('page'), '2');
    assert.equal(qs.get('pageSize'), '15');
    assert.equal(qs.get('accountType'), 'IndividualMerchant');
    assert.equal(qs.get('status'), 'Open');
    assert.equal(qs.get('searchTerm'), 'أحمد');
  });

  it('claims a case via POST /claim and passes X-Claim-Id on details, preview, review, approve, and reject', async () => {
    nextResponse = {
      status: 200,
      body: {
        succeeded: true,
        message: 'OK',
        data: {
          claimId: 'claim-abc',
          caseId: 'case-123',
          reviewerId: 'rev-1',
          reviewerName: 'Admin',
          claimedAtUtc: '2026-12-01T00:00:00Z',
          expiresAtUtc: '2026-12-01T00:30:00Z',
          ttlSecondsRemaining: 1800,
          status: 'Active',
        },
        errors: [],
      },
    };

    const claim = await verificationService.claimCase('case-123');
    assert.equal(claim.claimId, 'claim-abc');
    assert.equal(capturedCalls[0].method, 'POST');
    assert.equal(capturedCalls[0].url, '/api/administration/verification-cases/case-123/claim');

    // Details with X-Claim-Id
    await verificationService.getCaseDetails('case-123', 'claim-abc');
    assert.equal(capturedCalls[1].method, 'GET');
    assert.equal(capturedCalls[1].url, '/api/administration/verification-cases/case-123');
    assert.equal(capturedCalls[1].headers['x-claim-id'], 'claim-abc');

    // Document review with X-Claim-Id
    await verificationService.reviewDocument('case-123', 'doc-1', 'claim-abc', {
      status: 'Accepted',
      notes: 'Clear',
    });
    assert.equal(capturedCalls[2].method, 'PUT');
    assert.equal(
      capturedCalls[2].url,
      '/api/administration/verification-cases/case-123/documents/doc-1/review'
    );
    assert.equal(capturedCalls[2].headers['x-claim-id'], 'claim-abc');

    // Approve with X-Claim-Id
    await verificationService.approveCase('case-123', 'claim-abc', { notes: 'Verified' });
    assert.equal(capturedCalls[3].method, 'POST');
    assert.equal(
      capturedCalls[3].url,
      '/api/administration/verification-cases/case-123/decisions/approve'
    );
    assert.equal(capturedCalls[3].headers['x-claim-id'], 'claim-abc');
    assert.deepEqual(JSON.parse(capturedCalls[3].body!), { notes: 'Verified' });

    // Reject with X-Claim-Id & structured rejectionReasons
    await verificationService.rejectCase('case-123', 'claim-abc', {
      notes: 'Needs fix',
      rejectionReasons: [
        {
          targetType: 'Document',
          targetIdentifier: 'doc-1',
          reasonCode: 'BLURRY_IMAGE',
          description: 'Image is blurry',
          requiresReplacement: true,
        },
      ],
    });
    assert.equal(capturedCalls[4].method, 'POST');
    assert.equal(
      capturedCalls[4].url,
      '/api/administration/verification-cases/case-123/decisions/reject'
    );
    assert.equal(capturedCalls[4].headers['x-claim-id'], 'claim-abc');
    const rejectPayload = JSON.parse(capturedCalls[4].body!);
    assert.equal(rejectPayload.rejectionReasons.length, 1);
    assert.equal(rejectPayload.rejectionReasons[0].reasonCode, 'BLURRY_IMAGE');

    // Document preview with Authorization + X-Claim-Id
    nextResponse = { status: 200, body: null, contentType: 'image/png' };
    const blobRes = await verificationService.fetchDocumentBlob('case-123', 'doc-1', 'claim-abc');
    assert.equal(blobRes.objectUrl, 'blob:mock-url');
    assert.equal(
      capturedCalls[5].url,
      '/api/administration/verification-cases/case-123/documents/doc-1/preview'
    );
    assert.equal(capturedCalls[5].headers['x-claim-id'], 'claim-abc');
    assert.equal(capturedCalls[5].headers['authorization'], 'Bearer test-jwt-token');
  });

  it('surfaces 409 Conflict errors cleanly as ApiError', async () => {
    nextResponse = {
      status: 409,
      body: {
        succeeded: false,
        message: "Case is already claimed by reviewer 'Ali' until 2026-12-01T00:30:00Z.",
        errors: [],
      },
    };

    await assert.rejects(
      () => verificationService.claimCase('case-123'),
      (err: unknown) =>
        err instanceof ApiError &&
        err.statusCode === 409 &&
        err.message.includes('already claimed')
    );
  });

  it('requires at least one rejectionReason when rejecting a case', async () => {
    await assert.rejects(
      () =>
        verificationService.rejectCase('case-123', 'claim-abc', {
          notes: 'No reasons',
          rejectionReasons: [],
        }),
      /سبب رفض واحد على الأقل/
    );
  });
});

describe('Verification Types & Utils Alignment', () => {
  it('maps all 6 official AccountTypes and aligned DocumentTypes', () => {
    assert.equal(getAccountTypeLabel('Customer'), 'عميل فرد');
    assert.equal(getAccountTypeLabel('IndividualMerchant'), 'تاجر فرد');
    assert.equal(getAccountTypeLabel('CompanyMerchant'), 'شركة تجارية');
    assert.equal(getAccountTypeLabel('Driver'), 'سائق شاحنة');
    assert.equal(getAccountTypeLabel('TransportOffice'), 'مكتب نقل بري');
    assert.equal(getAccountTypeLabel('TransportCompany'), 'شركة نقل');

    assert.equal(getDocumentTypeLabel('LicenseFrontImage'), 'رخصة القيادة — الوجه الأمامي');
    assert.equal(getDocumentTypeLabel('LicenseBackImage'), 'رخصة القيادة — الوجه الخلفي');
    assert.equal(getDocumentTypeLabel('VehicleFrontImage'), 'المركبة — صورة أمامية');
    assert.equal(getDocumentTypeLabel('VehicleBackImage'), 'المركبة — صورة خلفية');
    assert.equal(getDocumentTypeLabel('VehicleSideImage'), 'المركبة — صورة جانبية');
    assert.equal(getDocumentTypeLabel('VehiclePlateImage'), 'المركبة — صورة اللوحة');
    assert.equal(getDocumentTypeLabel('RegistrationCardFront'), 'كرت التسجيل — الوجه الأمامي');
    assert.equal(getDocumentTypeLabel('RegistrationCardBack'), 'كرت التسجيل — الوجه الخلفي');
    assert.equal(getDocumentTypeLabel('OwnershipProofDocument'), 'إثبات الملكية');

    assert.equal(getCaseStatusInfo('Open').variant, 'info');
    assert.equal(getCaseStatusInfo('Claimed').variant, 'warning');
    assert.equal(getCaseStatusInfo('Completed').variant, 'success');
    assert.equal(getCaseStatusInfo('RejectedWaitingAction').variant, 'error');
    assert.equal(getDocumentAuditStatusInfo('Accepted').variant, 'success');
  });

  it('safely parses SnapshotDataPayload JSON', () => {
    const parsed = parseSnapshotPayload(
      JSON.stringify({
        fullName: 'سالم محمد',
        identityData: { documentNumber: '1234567890' },
      })
    );
    assert.equal(parsed.fullName, 'سالم محمد');
    assert.equal(parsed.identityData?.documentNumber, '1234567890');

    const malformed = parseSnapshotPayload('{invalid-json');
    assert.deepEqual(malformed, { raw: {} });
  });

  it('contains zero legacy /api/user-management/verifications/* or legacy type usages in src/', () => {
    const srcRoot = path.resolve(import.meta.dirname, '../src');
    const forbiddenPatterns = [
      /\/api\/user-management\/verifications/,
      /\bCommercialRequester\b/,
      /\bIndividualRequester\b/,
      /\bDriverLicenseFront\b/,
      /\bDriverLicenseBack\b/,
      /\bVehicleFront\b/,
      /\bVehicleBack\b/,
      /\bVehicleSide\b/,
      /\bVehiclePlate\b/,
      /\bVehicleRegistrationFront\b/,
      /\bVehicleRegistrationBack\b/,
      /\bVehicleOwnership\b/,
    ];

    function walk(dir: string): string[] {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      const files: string[] = [];
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          files.push(...walk(fullPath));
        } else if (/\.(ts|tsx)$/.test(entry.name)) {
          files.push(fullPath);
        }
      }
      return files;
    }

    const allFiles = walk(srcRoot);
    assert.ok(allFiles.length > 0);
    for (const file of allFiles) {
      const content = fs.readFileSync(file, 'utf8');
      for (const pattern of forbiddenPatterns) {
        assert.equal(
          pattern.test(content),
          false,
          `Found forbidden legacy pattern ${pattern} in ${file}`
        );
      }
    }
  });

  it('parses flat VehicleDraftPayload JSON and representativeData cleanly', () => {
    const payload = parseSnapshotPayload(
      JSON.stringify({
        vehicleType: 'HeavyTruck',
        make: 'Volvo',
        model: 'FH16',
        manufactureYear: 2024,
        plateNumber: 'PLT-991',
        chassisNumber: 'CHS-1234',
        color: 'أبيض',
        bodyType: 'Flatbed',
        registrationCardNumber: 'REG-8877',
        registrationIssuingAuthority: 'صنعاء',
        registrationIssueDate: '2024-01-01',
        registrationExpiryDate: '2029-01-01',
        representativeData: {
          fullName: 'مفوض الشركة',
          representativeRole: 'مدير تشغيل',
          identityDocumentNumber: 'ID-555',
        },
      })
    );

    assert.equal(payload.vehicleData?.make, 'Volvo');
    assert.equal(payload.vehicleData?.chassisNumber, 'CHS-1234');
    assert.equal(payload.vehicleData?.registrationCardNumber, 'REG-8877');
    assert.equal(payload.representativeData?.fullName, 'مفوض الشركة');
    assert.equal(payload.representativeData?.identityDocumentNumber, 'ID-555');
  });
});
