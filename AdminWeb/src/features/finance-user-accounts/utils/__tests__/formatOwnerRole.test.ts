import { describe, expect, it } from 'vitest';
import type { TFunction } from 'i18next';
import { extractNameInitials, formatOwnerRoleLabel } from '../formatOwnerRole.ts';

const mockT = ((key: string) => {
  const dict: Record<string, string> = {
    'userAccounts:roles.TRANSPORT_PARTNER': 'شريك نقل',
    'userAccounts:roles.SHIPPER_BUSINESS': 'شاحن تجاري',
    'userAccounts:roles.INDEPENDENT_DRIVER': 'سائق مستقل',
    'userAccounts:labels.customer': 'مستخدم',
  };
  return dict[key] ?? key;
}) as unknown as TFunction;

describe('formatOwnerRole', () => {
  it('maps raw backend role codes to clean Arabic labels', () => {
    expect(formatOwnerRoleLabel('TRANSPORT_PARTNER', mockT)).toBe('شريك نقل');
    expect(formatOwnerRoleLabel('SHIPPER_BUSINESS', mockT)).toBe('شاحن تجاري');
    expect(formatOwnerRoleLabel('IndependentDriver', mockT)).toBe('سائق مستقل');
    expect(formatOwnerRoleLabel(null, mockT)).toBe('مستخدم');
  });

  it('extracts up to 2 crisp name initials', () => {
    expect(extractNameInitials('سالم عبدالله حسين اليافعي')).toBe('سا');
    expect(extractNameInitials('أحمد')).toBe('أح');
    expect(extractNameInitials('')).toBe('؟');
  });
});
