import { describe, expect, it } from 'vitest';
import arLoads from '../../../shared/i18n/locales/ar/loadsMarketplace.json';
import { exportLoadsToCsv } from '../utils/exportLoadsCsv.ts';

describe('Loads Control Tower i18n & utilities', () => {
  it('uses canonical Arabic terms without banned words (الكفالة / التاجر / الترسية / الضمان المالي / نقلة)', () => {
    const serialized = JSON.stringify(arLoads);
    expect(serialized).not.toContain('الكفالة');
    expect(serialized).not.toContain('كفالة');
    expect(serialized).not.toContain('التاجر');
    expect(serialized).not.toContain('الترسية');
    expect(serialized).not.toContain('تمت الترسية');
    expect(serialized).not.toContain('الضمان المالي');
    expect(serialized).not.toContain('نقلة');
    expect(serialized).not.toContain('نقلات');
    expect(serialized).toContain('أجرة النقل المحجوزة');
  });

  it('has key Control Tower sections for detail page, pagination, and actor roles', () => {
    expect(arLoads.detail.routeMapTitle).toBeTruthy();
    expect(arLoads.detail.exactPinAdminOnly).toBeTruthy();
    expect(arLoads.pagination.summary).toBeTruthy();
    expect(arLoads.actorRoles.LoadOwner).toBeTruthy();
    expect(arLoads.actorRoles.WinningProvider).toBeTruthy();
  });

  it('exports CSV helper without throwing', () => {
    expect(typeof exportLoadsToCsv).toBe('function');
  });
});
