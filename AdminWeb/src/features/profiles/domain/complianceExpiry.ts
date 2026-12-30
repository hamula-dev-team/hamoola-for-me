import type { OperationalStatus } from '../../../shared/admin/types.ts';
import i18n from '../../../shared/i18n/index.ts';
import { formatHumanValue } from '../../../shared/utils/humanValues.ts';

export type ExpiryHealth = 'VALID' | 'EXPIRING_SOON' | 'EXPIRED';
export type ExpiryFilter = 'ALL' | ExpiryHealth;

export interface ExpiryMeta {
  health: ExpiryHealth;
  daysLeft: number;
  label: string;
  badgeClass: string;
}

const KNOWN_PROFILE_VALUE_KEYS = new Set([
  'INDIVIDUAL',
  'BUSINESS',
  'ACTIVE',
  'SUSPENDED',
  'REVOKED',
  'PENDING',
  'REJECTED',
  'CANCELLED',
  'TERMINATED',
  'ENDED',
  'PARTNER_INITIATED',
  'DRIVER_INITIATED',
]);

function parseIsoDayUtc(dateStr: string): number | null {
  const clean = dateStr.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const [y, m, d] = clean.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function getTodayUtcDayStartMs(referenceMs = Date.now()): number {
  const d = new Date(referenceMs);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function getExpiryMeta(
  dateStr: string | undefined | null,
  isAr: boolean,
  referenceMs = Date.now(),
): ExpiryMeta {
  const lng = isAr ? 'ar' : 'en';
  const targetMs = dateStr ? parseIsoDayUtc(dateStr) : null;
  const todayMs = getTodayUtcDayStartMs(referenceMs);

  if (targetMs === null) {
    return {
      health: 'VALID',
      daysLeft: 999,
      label: i18n.t('admin:profiles.expiry.notSet', { lng }),
      badgeClass: 'bg-[#F1F5F9] text-[#475569] dark:bg-[#334155] dark:text-[#CBD5E1]',
    };
  }

  const daysLeft = Math.round((targetMs - todayMs) / (1000 * 60 * 60 * 24));

  if (daysLeft < 0) {
    const overdue = Math.abs(daysLeft);
    return {
      health: 'EXPIRED',
      daysLeft,
      label: i18n.t('admin:profiles.expiry.expiredDaysAgo', { days: overdue, lng }),
      badgeClass: 'bg-[#FEE2E2] text-[#B91C1C] dark:bg-rose-500/15 dark:text-rose-300',
    };
  }

  if (daysLeft <= 30) {
    return {
      health: 'EXPIRING_SOON',
      daysLeft,
      label: i18n.t('admin:profiles.expiry.expiresInDays', { days: daysLeft, lng }),
      badgeClass: 'bg-[#FEF3C7] text-[#B45309] dark:bg-amber-500/15 dark:text-amber-300',
    };
  }

  return {
    health: 'VALID',
    daysLeft,
    label: i18n.t('admin:profiles.expiry.valid', { lng }),
    badgeClass: 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300',
  };
}

export function worstExpiryHealth(
  dates: Array<string | undefined | null>,
  referenceMs = Date.now(),
): ExpiryHealth {
  let worst: ExpiryHealth = 'VALID';
  for (const d of dates) {
    if (!d) continue;
    const { health } = getExpiryMeta(d, true, referenceMs);
    if (health === 'EXPIRED') return 'EXPIRED';
    if (health === 'EXPIRING_SOON') worst = 'EXPIRING_SOON';
  }
  return worst;
}

export function formatAssignmentType(
  assignmentType: 'FLEET' | 'INDEPENDENT',
  isAr: boolean,
): string {
  const lng = isAr ? 'ar' : 'en';
  return assignmentType === 'INDEPENDENT'
    ? i18n.t('admin:profiles.values.INDEPENDENT_OWNER', { lng })
    : i18n.t('admin:profiles.values.FLEET_DRIVER', { lng });
}

export function formatProfileValue(
  raw: string | undefined | null,
  isAr: boolean,
): string {
  if (!raw) return '—';
  if (KNOWN_PROFILE_VALUE_KEYS.has(raw)) {
    return i18n.t(`admin:profiles.values.${raw}`, { lng: isAr ? 'ar' : 'en' });
  }
  return formatHumanValue(raw, isAr);
}

export function getDocTypeLabel(docType: string, isAr: boolean): string {
  return i18n.t(`admin:profiles.docTypes.${docType}`, {
    lng: isAr ? 'ar' : 'en',
    defaultValue: docType,
  });
}

export function getOperationalStatusBadgeClass(status: OperationalStatus): string {
  if (status === 'ACTIVE') {
    return 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300';
  }
  if (status === 'SUSPENDED') {
    return 'bg-[#FEF3C7] text-[#B45309] dark:bg-amber-500/15 dark:text-amber-300';
  }
  return 'bg-[#FEE2E2] text-[#B91C1C] dark:bg-rose-500/15 dark:text-rose-300';
}
