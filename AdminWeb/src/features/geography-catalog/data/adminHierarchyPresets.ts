import { normalizeSearchText } from '../utils/arabicTextUtils.ts';

export const CUSTOM_HIERARCHY_PRESET_ID = '__custom__';

export interface AdminHierarchyLabelPreset {
  id: string;
  ar: string;
  en: string;
}

export const PRIMARY_REGION_LABEL_PRESETS: readonly AdminHierarchyLabelPreset[] = [
  { id: 'governorate', ar: 'المحافظة', en: 'Governorate' },
  { id: 'region', ar: 'المنطقة', en: 'Region' },
  { id: 'emirate', ar: 'الإمارة', en: 'Emirate' },
  { id: 'state', ar: 'الولاية', en: 'State' },
  { id: 'province', ar: 'المقاطعة', en: 'Province' },
  { id: 'territory', ar: 'الإقليم', en: 'Territory' },
  { id: 'admin_region', ar: 'المنطقة الإدارية', en: 'Administrative Region' },
];

export const SECONDARY_REGION_LABEL_PRESETS: readonly AdminHierarchyLabelPreset[] = [
  { id: 'none', ar: '', en: '' },
  { id: 'governorate', ar: 'المحافظة', en: 'Governorate' },
  { id: 'district', ar: 'المديرية', en: 'District' },
  { id: 'wilayat', ar: 'الولاية', en: 'Wilayat' },
  { id: 'center', ar: 'المركز / القسم', en: 'Center / Division' },
  { id: 'sub_governorate', ar: 'محافظة فرعية', en: 'Sub-Governorate' },
  { id: 'municipality', ar: 'البلدية', en: 'Municipality' },
  { id: 'qada', ar: 'القضاء', en: 'Qadaa' },
];

const COUNTRY_DEFAULT_HIERARCHY: Record<
  string,
  { primaryId: string; secondaryId: string }
> = {
  YE: { primaryId: 'governorate', secondaryId: 'district' },
  OM: { primaryId: 'governorate', secondaryId: 'wilayat' },
  SA: { primaryId: 'region', secondaryId: 'governorate' },
  AE: { primaryId: 'emirate', secondaryId: 'none' },
  KW: { primaryId: 'governorate', secondaryId: 'none' },
  BH: { primaryId: 'governorate', secondaryId: 'none' },
  QA: { primaryId: 'municipality', secondaryId: 'none' },
  EG: { primaryId: 'governorate', secondaryId: 'center' },
  JO: { primaryId: 'governorate', secondaryId: 'qada' },
  IQ: { primaryId: 'governorate', secondaryId: 'qada' },
  SY: { primaryId: 'governorate', secondaryId: 'district' },
  LB: { primaryId: 'governorate', secondaryId: 'qada' },
  PS: { primaryId: 'governorate', secondaryId: 'none' },
  SD: { primaryId: 'state', secondaryId: 'district' },
  LY: { primaryId: 'municipality', secondaryId: 'none' },
  TN: { primaryId: 'state', secondaryId: 'none' },
  DZ: { primaryId: 'state', secondaryId: 'district' },
  MA: { primaryId: 'region', secondaryId: 'province' },
  TR: { primaryId: 'province', secondaryId: 'district' },
  US: { primaryId: 'state', secondaryId: 'none' },
};

/** Resolves default Arabic/English L1 and optional L2 hierarchy terms for a country ISO-2 code. */
export function resolveCountryAdminLabelDefaults(isoAlpha2: string): {
  primaryAr: string;
  primaryEn: string;
  secondaryAr: string;
  secondaryEn: string;
} {
  const rule = COUNTRY_DEFAULT_HIERARCHY[isoAlpha2.trim().toUpperCase()] ?? {
    primaryId: 'governorate',
    secondaryId: 'none',
  };
  const l1 =
    PRIMARY_REGION_LABEL_PRESETS.find((p) => p.id === rule.primaryId) ??
    PRIMARY_REGION_LABEL_PRESETS[0];
  const l2 =
    SECONDARY_REGION_LABEL_PRESETS.find((p) => p.id === rule.secondaryId) ??
    SECONDARY_REGION_LABEL_PRESETS[0];
  return {
    primaryAr: l1.ar,
    primaryEn: l1.en,
    secondaryAr: l2.ar,
    secondaryEn: l2.en,
  };
}

/** Finds matching L1 preset ID for stored values, or returns CUSTOM_HIERARCHY_PRESET_ID. */
export function findMatchingPrimaryPresetId(ar: string, en: string): string {
  const nAr = normalizeSearchText(ar);
  const nEn = normalizeSearchText(en);
  const match = PRIMARY_REGION_LABEL_PRESETS.find(
    (p) => normalizeSearchText(p.ar) === nAr && normalizeSearchText(p.en) === nEn,
  );
  return match ? match.id : CUSTOM_HIERARCHY_PRESET_ID;
}

/** Finds matching L2 preset ID for stored values, or returns CUSTOM_HIERARCHY_PRESET_ID. */
export function findMatchingSecondaryPresetId(ar: string, en: string): string {
  const nAr = normalizeSearchText(ar);
  const nEn = normalizeSearchText(en);
  if (!nAr && !nEn) return 'none';
  const match = SECONDARY_REGION_LABEL_PRESETS.find(
    (p) => p.id !== 'none' && normalizeSearchText(p.ar) === nAr && normalizeSearchText(p.en) === nEn,
  );
  return match ? match.id : CUSTOM_HIERARCHY_PRESET_ID;
}
