export interface VerifiedFieldOption {
  value: string;
  labelAr: string;
  labelEn: string;
}

export const NATIONALITY_OPTIONS: VerifiedFieldOption[] = [
  { value: 'YE', labelAr: 'اليمن', labelEn: 'Yemen' },
  { value: 'SA', labelAr: 'السعودية', labelEn: 'Saudi Arabia' },
  { value: 'AE', labelAr: 'الإمارات', labelEn: 'UAE' },
  { value: 'OM', labelAr: 'عُمان', labelEn: 'Oman' },
  { value: 'KW', labelAr: 'الكويت', labelEn: 'Kuwait' },
  { value: 'QA', labelAr: 'قطر', labelEn: 'Qatar' },
  { value: 'BH', labelAr: 'البحرين', labelEn: 'Bahrain' },
  { value: 'EG', labelAr: 'مصر', labelEn: 'Egypt' },
  { value: 'JO', labelAr: 'الأردن', labelEn: 'Jordan' },
];

export const LICENSE_CATEGORIES: VerifiedFieldOption[] = [
  { value: 'HEAVY_TRANSPORT', labelAr: 'نقل ثقيل', labelEn: 'Heavy Transport' },
  { value: 'MEDIUM_TRANSPORT', labelAr: 'نقل متوسط', labelEn: 'Medium Transport' },
  { value: 'PUBLIC_WORKS', labelAr: 'معدات وأشغال عامة', labelEn: 'Public Works' },
];

export const UNIT_TYPES: VerifiedFieldOption[] = [
  {
    value: 'TRACTOR_WITH_TRAILER',
    labelAr: 'قاطرة مع مقطورة',
    labelEn: 'Tractor with Trailer',
  },
  { value: 'HEAVY_TRUCK', labelAr: 'شاحنة ثقيلة', labelEn: 'Heavy Truck' },
  { value: 'DYNA', labelAr: 'دينا', labelEn: 'Dyna' },
  { value: 'DUMP_TRUCK', labelAr: 'شاحنة قلاب', labelEn: 'Dump Truck' },
  {
    value: 'REFRIGERATED_TRUCK',
    labelAr: 'شاحنة مبردة',
    labelEn: 'Refrigerated Truck',
  },
  { value: 'TANKER_TRUCK', labelAr: 'شاحنة صهريج', labelEn: 'Tanker Truck' },
  { value: 'TRACTOR', labelAr: 'رأس قاطرة', labelEn: 'Tractor' },
  { value: 'HEAVY_EQUIPMENT', labelAr: 'معدات ثقيلة', labelEn: 'Heavy Equipment' },
];

export const BODY_TYPES: VerifiedFieldOption[] = [
  { value: 'FLATBED', labelAr: 'سطحة', labelEn: 'Flatbed' },
  { value: 'CLOSED_BOX', labelAr: 'صندوق مغلق', labelEn: 'Closed Box' },
  {
    value: 'CONTAINER_CARRIER',
    labelAr: 'حامل حاويات',
    labelEn: 'Container Carrier',
  },
  { value: 'REFRIGERATED', labelAr: 'مبرد', labelEn: 'Refrigerated' },
  { value: 'DUMP', labelAr: 'قلاب', labelEn: 'Dump' },
  { value: 'TANKER', labelAr: 'صهريج', labelEn: 'Tanker' },
  { value: 'OPEN_SIDES', labelAr: 'جوانب مفتوحة', labelEn: 'Open Sides' },
  {
    value: 'EQUIPMENT_CARRIER',
    labelAr: 'حامل معدات',
    labelEn: 'Equipment Carrier',
  },
  { value: 'OTHER', labelAr: 'أخرى', labelEn: 'Other' },
];

const VALUE_LABELS: Record<string, { ar: string; en: string }> = {
  NATIONAL_ID: { ar: 'بطاقة هوية وطنية', en: 'National ID' },
  INDEPENDENT: { ar: 'سائق مستقل', en: 'Independent Driver' },
  FLEET: { ar: 'سائق أسطول', en: 'Fleet Driver' },
  BUSINESS_SHIPPER: { ar: 'شاحن تجاري', en: 'Business Shipper' },
  COMPANY: { ar: 'شركة نقل', en: 'Transport Partner' },
  TRANSPORT_PARTNER: { ar: 'شركة نقل', en: 'Transport Partner' },
  DRIVER: { ar: 'سائق', en: 'Driver' },
  SHIPPER: { ar: 'شاحن', en: 'Shipper' },
  PARTNER: { ar: 'شركة نقل', en: 'Transport Partner' },
};

const ALL_OPTION_MAP: Record<string, VerifiedFieldOption> = Object.fromEntries(
  [...NATIONALITY_OPTIONS, ...LICENSE_CATEGORIES, ...UNIT_TYPES, ...BODY_TYPES].map(
    (opt) => [opt.value, opt],
  ),
);

export function formatHumanValue(raw: string | undefined, isAr: boolean): string {
  if (!raw) return '—';
  const opt = ALL_OPTION_MAP[raw];
  if (opt) return isAr ? opt.labelAr : opt.labelEn;
  const known = VALUE_LABELS[raw];
  if (known) return isAr ? known.ar : known.en;
  return raw;
}
