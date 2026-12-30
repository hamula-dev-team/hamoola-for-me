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
    actionCode.startsWith('IDENTITY_SESSION') ||
    actionCode === 'IDENTITY_OTP_RATE_LIMIT_RESET' ||
    actionCode === 'IDENTITY_USER_BANNED' ||
    actionCode === 'IDENTITY_USER_UNBANNED' ||
    actionCode.includes('LOCKED') ||
    actionCode.includes('UNLOCKED') ||
    actionCode.includes('LOCKOUT') ||
    actionCode.includes('PASSWORD')
  ) {
    return 'SECURITY';
  }
  return 'GOVERNANCE';
}

export function resolveAuditBadgeTone(actionCode: string): string {
  if (
    actionCode.endsWith('_APPROVED') ||
    actionCode.endsWith('_ACTIVE') ||
    actionCode.endsWith('_UNLOCKED') ||
    actionCode.endsWith('_UNBANNED') ||
    actionCode.endsWith('_UNSUSPENDED') ||
    actionCode.endsWith('_RESTORED') ||
    actionCode === 'VERIFICATION_APPROVED'
  ) {
    return 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300';
  }
  if (
    actionCode.endsWith('_REJECTED') ||
    actionCode.endsWith('_FAILED') ||
    actionCode.endsWith('_REVOKED') ||
    actionCode.endsWith('_REVOKED_ALL') ||
    actionCode.endsWith('_BANNED')
  ) {
    return 'bg-[#FEE2E2] text-[#B91C1C] dark:bg-rose-500/15 dark:text-rose-300';
  }
  if (
    actionCode.endsWith('_LOCKED') ||
    actionCode.endsWith('_SUSPENDED') ||
    actionCode.endsWith('_RESET') ||
    actionCode === 'STAFF_STATUS_UPDATED' ||
    actionCode === 'STAFF_STATUS_CHANGED' ||
    actionCode === 'IDENTITY_USER_PHONE_CHANGED' ||
    actionCode === 'IDENTITY_PORTAL_TOGGLED' ||
    actionCode === 'IDENTITY_NATIONALITY_TOGGLED'
  ) {
    return 'bg-[#FEF3C7] text-[#B45309] dark:bg-amber-500/15 dark:text-amber-300';
  }
  if (
    actionCode === 'STAFF_LOGIN_SUCCESS' ||
    actionCode === 'ADMIN_LOGIN_SUCCESS' ||
    actionCode === 'VERIFICATION_DOSSIER_DECIDED'
  ) {
    return 'bg-[#EFF6FF] text-[#1D4ED8] dark:bg-blue-500/15 dark:text-blue-300';
  }
  if (actionCode === 'VERIFICATION_CLOSED') {
    return 'bg-[#F1F5F9] text-[#475569] dark:bg-[#334155] dark:text-[#CBD5E1]';
  }
  return 'bg-[#EEF2FF] text-[#4338CA] dark:bg-indigo-500/15 dark:text-indigo-300';
}

export function resolveAuditActionLabel(
  actionCode: string,
  t: TFunction<'admin'>,
): string {
  return t(`audit.actions.${actionCode}`, {
    defaultValue: t('audit.actions.GENERIC_ACTION', {
      actionCode,
      defaultValue: actionCode,
    }),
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
