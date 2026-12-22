import type { TFunction } from 'i18next';

export interface PermissionLabelItem {
  code: string;
  nameAr: string;
  nameEn: string;
}

export type AuditCategoryFilter =
  | 'ALL'
  | 'VERIFICATION'
  | 'SECURITY'
  | 'GOVERNANCE';

export type AuditBadgeTone = 'emerald' | 'crimson' | 'amber' | 'sky' | 'indigo';

export function resolveAuditCategory(actionCode: string): Exclude<AuditCategoryFilter, 'ALL'> {
  if (actionCode.startsWith('VERIFICATION_')) {
    return 'VERIFICATION';
  }
  if (
    actionCode.startsWith('STAFF_LOGIN_') ||
    actionCode.startsWith('ADMIN_LOGIN_') ||
    actionCode.includes('LOCKED') ||
    actionCode.includes('UNLOCKED') ||
    actionCode.includes('PASSWORD')
  ) {
    return 'SECURITY';
  }
  return 'GOVERNANCE';
}

export function resolveAuditBadgeTone(actionCode: string): string {
  switch (actionCode) {
    case 'VERIFICATION_APPROVED':
    case 'STAFF_ACCOUNT_UNLOCKED':
    case 'ENTITY_ACTIVE':
      return 'bg-[#DCFCE7] text-[#15803D]';
    case 'VERIFICATION_REJECTED':
    case 'STAFF_LOGIN_FAILED':
    case 'ADMIN_LOGIN_FAILED':
    case 'ENTITY_REVOKED':
      return 'bg-[#FEE2E2] text-[#B91C1C]';
    case 'STAFF_LOGIN_LOCKED':
    case 'ADMIN_LOGIN_LOCKED':
    case 'STAFF_STATUS_UPDATED':
    case 'STAFF_PASSWORD_RESET':
    case 'ENTITY_SUSPENDED':
      return 'bg-[#FEF3C7] text-[#B45309]';
    case 'STAFF_LOGIN_SUCCESS':
    case 'ADMIN_LOGIN_SUCCESS':
      return 'bg-[#EFF6FF] text-[#1D4ED8]';
    case 'VERIFICATION_CLOSED':
      return 'bg-[#F1F5F9] text-[#475569]';
    default:
      return 'bg-[#EEF2FF] text-[#4338CA]';
  }
}

export function resolveAuditActionLabel(
  actionCode: string,
  t: TFunction<'admin'>,
): string {
  return t(`audit.actions.${actionCode}`, {
    defaultValue: t('audit.actions.SYSTEM_SETTING_UPDATED'),
  });
}

export function resolveAuditTargetLabel(
  targetSchema: string,
  targetTable: string,
  t: TFunction<'admin'>,
): string {
  const composite = `${targetSchema}.${targetTable}`;
  return t(`audit.targets.${composite}`, {
    defaultValue: '—',
  });
}

export function resolveAuditPermissionLabel(
  permissionCode: string | null,
  permissions: readonly PermissionLabelItem[],
  isAr: boolean,
): string {
  if (!permissionCode) {
    return '—';
  }
  const found = permissions.find((p) => p.code === permissionCode);
  if (!found) {
    return '—';
  }
  return isAr ? found.nameAr : found.nameEn;
}
