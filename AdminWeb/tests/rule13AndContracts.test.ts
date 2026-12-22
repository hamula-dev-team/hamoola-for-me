import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { getExpiryMeta, worstExpiryHealth } from '../src/features/profiles/domain/complianceExpiry.ts';
import { mapServerRequestToItem, mapServerShippers } from '../src/shared/admin/adminMappers.ts';
import {
  cloneMultipartBody,
  requestAdminApi,
  sendAdminKeepalivePost,
} from '../src/shared/api/httpClient.ts';
import {
  bumpAdminSessionGeneration,
  getActiveAdminToken,
  setActiveAdminToken,
} from '../src/shared/auth/sessionManager.ts';

function makeJwt(expOffsetSeconds: number): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + expOffsetSeconds;
  const payload = Buffer.from(JSON.stringify({ sub: 'staff-1', exp })).toString('base64url');
  return `${header}.${payload}.sig`;
}

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const nextKey = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v as Record<string, unknown>, nextKey));
    } else {
      keys.push(nextKey);
    }
  }
  return keys.sort();
}

test('EN/AR locale files preserve 100% key parity across all namespaces', () => {
  const base = path.resolve(import.meta.dirname, '../src/shared/i18n/locales');
  for (const ns of ['common', 'auth', 'admin']) {
    const ar = JSON.parse(fs.readFileSync(path.join(base, 'ar', `${ns}.json`), 'utf8')) as Record<string, unknown>;
    const en = JSON.parse(fs.readFileSync(path.join(base, 'en', `${ns}.json`), 'utf8')) as Record<string, unknown>;
    assert.deepEqual(flattenKeys(ar), flattenKeys(en), `Locale mismatch in ${ns}.json`);
  }
});

test('Rule 13: requestAdminApi deduplicates concurrent 401 refresh via Single-Flight and replays cloned FormData', async () => {
  const originalFetch = globalThis.fetch;
  const oldToken = makeJwt(3600);
  const freshToken = makeJwt(7200);
  setActiveAdminToken(oldToken);
  bumpAdminSessionGeneration();

  let refreshCount = 0;
  let protectedAttempt = 0;

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/api/v1/staff/auth/refresh')) {
      refreshCount += 1;
      await new Promise((r) => setTimeout(r, 15));
      return new Response(
        JSON.stringify({
          success: true,
          code: 'OK',
          message: 'OK',
          data: {
            accessToken: freshToken,
            tokenType: 'Bearer',
            expiresAt: new Date(Date.now() + 7200_000).toISOString(),
            staff: {
              staffId: 's1',
              employeeCode: 'HML-EMP-001',
              email: 'admin@hamoola.com',
              fullNameAr: 'مدير',
              fullNameEn: 'Admin',
              departmentCode: 'EXECUTIVE',
              employmentStatus: 'ACTIVE',
              isSystemProtected: true,
              isSuperAdmin: true,
              roles: ['SUPER_ADMIN'],
              permissions: ['staff.view'],
              lastLoginAt: null,
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    protectedAttempt += 1;
    const authHeader = (init?.headers as Record<string, string>)?.Authorization;
    if (authHeader === `Bearer ${oldToken}`) {
      return new Response(JSON.stringify({ success: false, code: 'UNAUTHORIZED', message: 'Expired' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    assert.equal(authHeader, `Bearer ${freshToken}`);
    return new Response(JSON.stringify({ success: true, code: 'OK', message: 'OK', data: { ok: true } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    const form = new FormData();
    form.append('note', 'audit-doc');
    const cloned = cloneMultipartBody(form);
    assert.equal(cloned.get('note'), 'audit-doc');
    assert.notEqual(cloned, form);

    const [r1, r2, r3] = await Promise.all([
      requestAdminApi<{ ok: boolean }>('/api/v1/staff/members', { method: 'GET', language: 'ar' }),
      requestAdminApi<{ ok: boolean }>('/api/v1/staff/audit-logs', { method: 'GET', language: 'ar' }),
      requestAdminApi<{ ok: boolean }>('/api/v1/staff/upload', { method: 'POST', language: 'ar', body: form }),
    ]);

    assert.equal(refreshCount, 1);
    assert.equal(protectedAttempt, 6);
    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);
    assert.equal(r3.ok, true);
    assert.equal(getActiveAdminToken(), freshToken);
  } finally {
    globalThis.fetch = originalFetch;
    setActiveAdminToken(null);
  }
});

test('Rule 13: 5xx gateway error preserves active session token and keepalive POST never throws', async () => {
  const originalFetch = globalThis.fetch;
  const activeToken = makeJwt(3600);
  setActiveAdminToken(activeToken);

  let seenKeepalive = false;

  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    if (init?.keepalive) {
      seenKeepalive = true;
      throw new Error('Network terminated');
    }
    return new Response('Bad Gateway', { status: 502 });
  }) as typeof fetch;

  try {
    const res = await requestAdminApi('/api/v1/staff/system-settings', {
      method: 'GET',
      language: 'en',
    });
    assert.equal(res.ok, false);
    assert.equal(res.status, 502);
    assert.equal(res.fallbackKey, 'common:errors.http.serverError');
    assert.equal(getActiveAdminToken(), activeToken);

    const released = await sendAdminKeepalivePost('/api/v1/verification/admin/requests/req-1/return', {
      language: 'ar',
      body: { voluntaryClose: true },
    });
    assert.equal(seenKeepalive, true);
    assert.equal(released, false);
  } finally {
    globalThis.fetch = originalFetch;
    setActiveAdminToken(null);
  }
});

test('Cross-project DTO mappers & expiry evaluator match backend contracts cleanly', () => {
  const { shippers } = mapServerShippers([
    {
      shipperId: 'shp-1',
      portalAccountId: 'pa-1',
      userId: 'usr-1',
      shipperType: 'SHIPPER_INDIVIDUAL',
      operationalStatus: 'ACTIVE',
      statusReason: null,
      firstName: 'أحمد',
      secondName: 'علي',
      thirdName: 'محمد',
      lastName: 'صالح',
      fullName: 'أحمد علي محمد صالح',
      idDocumentType: 'NATIONAL_ID',
      nationalityCode: 'YE',
      idNumber: '123456',
      idIssuingAuthority: 'Sanaa',
      idIssueDate: '2022-01-01',
      idExpiryDate: '2028-01-01',
      placeOfBirth: 'Sanaa',
      dateOfBirth: '1995-05-05',
      enterpriseName: null,
      commercialRegistrationNumber: null,
      crExpiryDate: null,
      countryCode: '+967',
      phoneNumber: '777000111',
      customerCode: 'HML-CUS-00001',
      sourceRequestId: 'req-1',
      identitySourceRequestId: 'req-1',
      approvedAt: '2026-12-01T10:00:00Z',
      approvedByStaffCode: 'HML-EMP-001',
      approvedIdentityDocuments: [],
      approvedCompanyDocuments: [],
    },
  ]);

  assert.equal(shippers[0].customerCode, 'HML-CUS-00001');

  const reqItem = mapServerRequestToItem({
    requestId: 'req-1',
    userId: 'usr-1',
    portalAccountId: 'pa-1',
    requestType: 'PERSONAL_ID',
    subRoleLabel: 'SHIPPER',
    submissionGroupId: null,
    attemptNumber: 2,
    status: 'SUBMITTED',
    applicantName: 'أحمد صالح',
    applicantPhone: '+967777000111',
    submittedAt: '2026-12-10T12:00:00Z',
    reviewedAt: null,
    reviewedByStaffId: null,
    rejectionReason: null,
    isAssignedToCaller: true,
    isAssignedToOther: false,
    assignedStaffId: 'staff-1',
    assignedStaffNameAr: 'سالم',
    assignedStaffNameEn: 'Salem',
    assignedStaffEmployeeCode: 'HML-EMP-002',
    assignedAt: '2026-12-10T12:05:00Z',
    assignmentExpiresAt: '2026-12-10T12:20:00Z',
    assignmentVersion: 3,
    hasSavedDraft: false,
    reviewDraftData: null,
    reviewDraftNotes: null,
    submittedDraft: { first_name: 'أحمد' },
    documents: [],
  });
  assert.equal(reqItem.assignmentVersion, 3);

  const refMs = Date.UTC(2026, 11, 15);
  assert.equal(getExpiryMeta('2026-12-10', false, refMs).health, 'EXPIRED');
  assert.equal(getExpiryMeta('2026-12-25', false, refMs).health, 'EXPIRING_SOON');
  assert.equal(worstExpiryHealth(['2027-06-01', '2026-12-20'], refMs), 'EXPIRING_SOON');
});
