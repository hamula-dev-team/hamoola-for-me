import { describe, expect, it } from 'vitest';
import i18next from 'i18next';
import arAdmin from '../../../shared/i18n/locales/ar/admin.json';
import enAdmin from '../../../shared/i18n/locales/en/admin.json';
import { formatServerTimestamp } from '../../../shared/admin/adminMappers.ts';
import {
  resolveAuditActionLabel,
  resolveAuditBadgeTone,
  resolveAuditCategory,
  resolveAuditTargetLabel,
} from '../domain/auditPresentation.ts';

async function createTranslator(lng: 'ar' | 'en') {
  const instance = i18next.createInstance();
  await instance.init({
    lng,
    resources: {
      ar: { admin: arAdmin },
      en: { admin: enAdmin },
    },
    defaultNS: 'admin',
  });
  return instance.getFixedT(lng, 'admin');
}

describe('auditPresentation & formatServerTimestamp', () => {
  it('resolves distinct Arabic and English labels for verification, profiles, identity, and rbac actions', async () => {
    const tAr = await createTranslator('ar');
    const tEn = await createTranslator('en');

    const codes = [
      'VERIFICATION_DOSSIER_DECIDED',
      'PROFILES_SHIPPER_STATUS_SUSPENDED',
      'IDENTITY_DELETION_REJECTED',
      'ROLE_UPDATED',
      'PERMISSION_UPDATED',
      'STAFF_ACCESS_UPDATED',
    ];

    for (const code of codes) {
      const arLabel = resolveAuditActionLabel(code, tAr);
      const enLabel = resolveAuditActionLabel(code, tEn);
      expect(arLabel).not.toBe(arAdmin.audit.actions.SYSTEM_SETTING_UPDATED);
      expect(enLabel).not.toBe(enAdmin.audit.actions.SYSTEM_SETTING_UPDATED);
      expect(arLabel.length).toBeGreaterThan(2);
      expect(enLabel.length).toBeGreaterThan(2);
    }
  });

  it('never falls back to SYSTEM_SETTING_UPDATED for unknown action codes', async () => {
    const tAr = await createTranslator('ar');
    const tEn = await createTranslator('en');

    const arUnknown = resolveAuditActionLabel('UNMAPPED_FUTURE_ACTION', tAr);
    const enUnknown = resolveAuditActionLabel('UNMAPPED_FUTURE_ACTION', tEn);

    expect(arUnknown).not.toBe(arAdmin.audit.actions.SYSTEM_SETTING_UPDATED);
    expect(enUnknown).not.toBe(enAdmin.audit.actions.SYSTEM_SETTING_UPDATED);
    expect(arUnknown).toContain('UNMAPPED_FUTURE_ACTION');
    expect(enUnknown).toContain('UNMAPPED_FUTURE_ACTION');
  });

  it('categorizes verification, security, and governance actions accurately', () => {
    expect(resolveAuditCategory('VERIFICATION_DOSSIER_DECIDED')).toBe('VERIFICATION');
    expect(resolveAuditCategory('STAFF_LOGIN_SUCCESS')).toBe('SECURITY');
    expect(resolveAuditCategory('IDENTITY_USER_LOCKED')).toBe('SECURITY');
    expect(resolveAuditCategory('IDENTITY_USER_BANNED')).toBe('SECURITY');
    expect(resolveAuditCategory('IDENTITY_SESSION_REVOKED')).toBe('SECURITY');
    expect(resolveAuditCategory('IDENTITY_OTP_RATE_LIMIT_RESET')).toBe('SECURITY');
    expect(resolveAuditCategory('PROFILES_SHIPPER_STATUS_SUSPENDED')).toBe('GOVERNANCE');
    expect(resolveAuditCategory('IDENTITY_DELETION_REJECTED')).toBe('GOVERNANCE');
    expect(resolveAuditCategory('ROLE_UPDATED')).toBe('GOVERNANCE');
  });

  it('assigns semantic badge tones for profiles, identity, and verification actions', () => {
    expect(resolveAuditBadgeTone('PROFILES_SHIPPER_STATUS_ACTIVE')).toContain('#DCFCE7');
    expect(resolveAuditBadgeTone('PROFILES_SHIPPER_STATUS_SUSPENDED')).toContain('#FEF3C7');
    expect(resolveAuditBadgeTone('PROFILES_SHIPPER_STATUS_REVOKED')).toContain('#FEE2E2');
    expect(resolveAuditBadgeTone('IDENTITY_DELETION_REJECTED')).toContain('#FEE2E2');
    expect(resolveAuditBadgeTone('IDENTITY_DELETION_APPROVED')).toContain('#DCFCE7');
    expect(resolveAuditBadgeTone('VERIFICATION_DOSSIER_DECIDED')).toContain('#EFF6FF');
  });

  it('resolves identity and rbac target labels', async () => {
    const tAr = await createTranslator('ar');
    expect(resolveAuditTargetLabel('identity', 'account_deletion_requests', tAr)).toBe(
      'طلبات حذف الحسابات',
    );
    expect(resolveAuditTargetLabel('rbac', 'roles', tAr)).toBe('الأدوار الوظيفية');
  });

  it('formats UTC and timezone-naive timestamps into local YYYY-MM-DD HH:mm', () => {
    const expectedFromUtc = (() => {
      const d = new Date('2026-12-28T00:57:27.000Z');
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const hh = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
    })();

    expect(formatServerTimestamp('2026-12-28T00:57:27.000Z')).toBe(expectedFromUtc);
    expect(formatServerTimestamp('2026-12-28T00:57:27+00:00')).toBe(expectedFromUtc);
    expect(formatServerTimestamp('2026-12-28T00:57:27')).toBe(expectedFromUtc);
    expect(formatServerTimestamp(null)).toBe('—');
  });
});
