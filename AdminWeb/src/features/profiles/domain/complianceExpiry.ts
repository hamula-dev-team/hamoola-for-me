import type { OperationalStatus } from '../../../shared/admin/types.ts';
import { formatHumanValue } from '../../verification-queue/domain/verificationSchemas.ts';

export type ExpiryHealth = 'VALID' | 'EXPIRING_SOON' | 'EXPIRED';
export type ExpiryFilter = 'ALL' | ExpiryHealth;

export interface ExpiryMeta {
  health: ExpiryHealth;
  daysLeft: number;
  label: string;
  badgeClass: string;
}

const REFERENCE_TODAY_ISO = '2026-12-15';

function parseIsoDayUtc(dateStr: string): number | null {
  const clean = dateStr.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const [y, m, d] = clean.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function getExpiryMeta(
  dateStr: string | undefined | null,
  isAr: boolean,
): ExpiryMeta {
  const targetMs = dateStr ? parseIsoDayUtc(dateStr) : null;
  const todayMs = parseIsoDayUtc(REFERENCE_TODAY_ISO) ?? Date.now();

  if (targetMs === null) {
    return {
      health: 'VALID',
      daysLeft: 999,
      label: isAr ? 'غير محدد' : 'Not set',
      badgeClass: 'bg-[#F1F5F9] text-[#475569]',
    };
  }

  const daysLeft = Math.round((targetMs - todayMs) / (1000 * 60 * 60 * 24));

  if (daysLeft < 0) {
    const overdue = Math.abs(daysLeft);
    return {
      health: 'EXPIRED',
      daysLeft,
      label: isAr ? `منتهي منذ ${overdue} يوم` : `Expired ${overdue}d ago`,
      badgeClass: 'bg-[#FEE2E2] text-[#B91C1C]',
    };
  }

  if (daysLeft <= 30) {
    return {
      health: 'EXPIRING_SOON',
      daysLeft,
      label: isAr ? `ينتهي خلال ${daysLeft} يوم` : `Expires in ${daysLeft}d`,
      badgeClass: 'bg-[#FEF3C7] text-[#B45309]',
    };
  }

  return {
    health: 'VALID',
    daysLeft,
    label: isAr ? 'ساري' : 'Valid',
    badgeClass: 'bg-[#DCFCE7] text-[#15803D]',
  };
}

export function worstExpiryHealth(
  dates: Array<string | undefined | null>,
): ExpiryHealth {
  let worst: ExpiryHealth = 'VALID';
  for (const d of dates) {
    if (!d) continue;
    const { health } = getExpiryMeta(d, true);
    if (health === 'EXPIRED') return 'EXPIRED';
    if (health === 'EXPIRING_SOON') worst = 'EXPIRING_SOON';
  }
  return worst;
}

const EXTRA_LABELS: Record<string, { ar: string; en: string }> = {
  INDIVIDUAL: { ar: 'شاحن فردي', en: 'Individual Shipper' },
  BUSINESS: { ar: 'شاحن تجاري', en: 'Business Shipper' },
  ACTIVE: { ar: 'نشط ومعتمد', en: 'Active' },
  SUSPENDED: { ar: 'معلّق', en: 'Suspended' },
  REVOKED: { ar: 'ملغى الاعتماد', en: 'Revoked' },
  PENDING: { ar: 'بانتظار القبول', en: 'Pending' },
  REJECTED: { ar: 'مرفوض', en: 'Rejected' },
  CANCELLED: { ar: 'ملغي', en: 'Cancelled' },
  TERMINATED: { ar: 'منتهي', en: 'Terminated' },
  ENDED: { ar: 'عهدة منتهية', en: 'Ended' },
  PARTNER_INITIATED: { ar: 'دعوة من الشركة', en: 'Partner Invite' },
  DRIVER_INITIATED: { ar: 'طلب من السائق', en: 'Driver Request' },
};

export function formatAssignmentType(
  assignmentType: 'FLEET' | 'INDEPENDENT',
  isAr: boolean,
): string {
  if (assignmentType === 'INDEPENDENT') {
    return isAr ? 'سائق مستقل (مالك)' : 'Independent (Owner)';
  }
  return isAr ? 'سائق أسطول' : 'Fleet Driver';
}

export function formatProfileValue(
  raw: string | undefined | null,
  isAr: boolean,
): string {
  if (!raw) return '—';
  const extra = EXTRA_LABELS[raw];
  if (extra) return isAr ? extra.ar : extra.en;
  return formatHumanValue(raw, isAr);
}

const DOC_TYPE_LABELS: Record<string, { ar: string; en: string }> = {
  ID_FRONT: { ar: 'الهوية الوطنية (الوجه)', en: 'National ID (Front)' },
  ID_BACK: { ar: 'الهوية الوطنية (الظهر)', en: 'National ID (Back)' },
  SELFIE_WITH_ID: { ar: 'صورة التحقق الحي مع الهوية', en: 'Selfie with ID' },
  LICENSE_FRONT: { ar: 'رخصة القيادة (الوجه)', en: 'Driver License (Front)' },
  LICENSE_BACK: { ar: 'رخصة القيادة (الظهر)', en: 'Driver License (Back)' },
  COMMERCIAL_GUARANTEE: { ar: 'وثيقة الضمان التجاري', en: 'Commercial Guarantee' },
  CR_PDF: { ar: 'السجل التجاري (PDF)', en: 'Commercial Register (PDF)' },
  CR_FRONT: { ar: 'السجل التجاري (الوجه)', en: 'Commercial Register (Front)' },
  CR_BACK: { ar: 'السجل التجاري (الظهر)', en: 'Commercial Register (Back)' },
  TAX_CARD: { ar: 'البطاقة الضريبية', en: 'Tax Card' },
  TRANSPORT_LICENSE: { ar: 'ترخيص مزاولة النقل البري', en: 'Transport License' },
  VEHICLE_FRONT: { ar: 'المركبة من الأمام', en: 'Vehicle Front' },
  VEHICLE_BACK: { ar: 'المركبة من الخلف', en: 'Vehicle Back' },
  VEHICLE_SIDE: { ar: 'المركبة من الجانب', en: 'Vehicle Side' },
  VEHICLE_PLATE: { ar: 'لوحة المركبة', en: 'Vehicle Plate' },
  REG_CARD_FRONT: { ar: 'استمارة السير (الوجه)', en: 'Registration Card (Front)' },
  REG_CARD_BACK: { ar: 'استمارة السير (الظهر)', en: 'Registration Card (Back)' },
  TRAILER_PLATE: { ar: 'لوحة المقطورة', en: 'Trailer Plate' },
  TRAILER_REG_CARD: { ar: 'استمارة المقطورة', en: 'Trailer Registration Card' },
  OWNERSHIP_PROOF: { ar: 'إثبات الملكية / التفويض', en: 'Ownership Proof' },
};

export function getDocTypeLabel(docType: string, isAr: boolean): string {
  const known = DOC_TYPE_LABELS[docType];
  if (known) return isAr ? known.ar : known.en;
  return docType;
}

export function getOperationalStatusBadgeClass(status: OperationalStatus): string {
  if (status === 'ACTIVE') return 'bg-[#DCFCE7] text-[#15803D]';
  if (status === 'SUSPENDED') return 'bg-[#FEF3C7] text-[#B45309]';
  return 'bg-[#FEE2E2] text-[#B91C1C]';
}
