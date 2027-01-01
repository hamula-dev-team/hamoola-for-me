import type {
  MarketplacePricingMode,
  MarketplaceSearchFilters,
  MarketplaceSortBy,
} from '../types/marketplace.types.ts';

export type UiLang = 'ar' | 'en';

export interface MarketplaceFilterDraft {
  originRegionId: string;
  originCityId: string;
  originDistrictId: string;
  originHubId: string;
  destinationRegionId: string;
  destinationCityId: string;
  destinationDistrictId: string;
  destinationHubId: string;
  eitherEndCityId: string;
  publicLoadNumber: string;
  cargoCategoryId: string;
  pricingMode: '' | MarketplacePricingMode;
  pickupDate: string;
  truckTypeId: string;
  bodyTypeId: string;
  trailerTypeId: string;
  currency: string;
  radiusCityId: string;
  radiusKm: string;
  hasPhotos: boolean;
  sortBy: MarketplaceSortBy;
}

export const EMPTY_FILTER_DRAFT: MarketplaceFilterDraft = {
  originRegionId: '',
  originCityId: '',
  originDistrictId: '',
  originHubId: '',
  destinationRegionId: '',
  destinationCityId: '',
  destinationDistrictId: '',
  destinationHubId: '',
  eitherEndCityId: '',
  publicLoadNumber: '',
  cargoCategoryId: '',
  pricingMode: '',
  pickupDate: '',
  truckTypeId: '',
  bodyTypeId: '',
  trailerTypeId: '',
  currency: '',
  radiusCityId: '',
  radiusKm: '',
  hasPhotos: false,
  sortBy: 'newest',
};

export function marketplaceFilterDraftFromFilters(
  filters: MarketplaceSearchFilters,
): MarketplaceFilterDraft {
  return {
    originRegionId: filters.originRegionId ?? '',
    originCityId: filters.originCityId ?? '',
    originDistrictId: filters.originDistrictId ?? '',
    originHubId: filters.originHubId ?? '',
    destinationRegionId: filters.destinationRegionId ?? '',
    destinationCityId: filters.destinationCityId ?? '',
    destinationDistrictId: filters.destinationDistrictId ?? '',
    destinationHubId: filters.destinationHubId ?? '',
    eitherEndCityId: filters.eitherEndCityId ?? '',
    publicLoadNumber: filters.publicLoadNumber ?? '',
    cargoCategoryId: filters.cargoCategoryId ?? '',
    pricingMode: filters.pricingMode ?? '',
    pickupDate: filters.pickupDate ?? '',
    truckTypeId: filters.truckTypeId ?? '',
    bodyTypeId: filters.bodyTypeId ?? '',
    trailerTypeId: filters.trailerTypeId ?? '',
    currency: filters.currency ?? '',
    radiusCityId: filters.radiusCityId ?? '',
    radiusKm: filters.radiusKm === undefined ? '' : String(filters.radiusKm),
    hasPhotos: filters.hasPhotos === true,
    sortBy: filters.sortBy ?? 'newest',
  };
}

export function formatUtcTimestamp(
  iso: string | null | undefined,
  _lang: UiLang,
): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} • ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatNumeric(
  value: number | null | undefined,
  lang: UiLang,
  maxFractionDigits = 2,
): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ar-EG-u-nu-latn', {
    maximumFractionDigits: maxFractionDigits,
  }).format(value);
}

const CURRENCY_LABELS_AR: Record<string, string> = {
  YER: 'ريال يمني',
  SAR: 'ريال سعودي',
  USD: 'دولار أمريكي',
  AED: 'درهم إماراتي',
  OMR: 'ريال عماني',
  KWD: 'دينار كويتي',
  QAR: 'ريال قطري',
  BHD: 'دينار بحريني',
};

export function formatCurrencyLabel(currencyCode: string, lang: UiLang): string {
  const code = (currencyCode || '').trim().toUpperCase();
  if (!code) return '';
  if (lang === 'en') return code;
  return CURRENCY_LABELS_AR[code] ?? code;
}

export function formatMoneyAmount(
  amount: number | null | undefined,
  currencyCode: string,
  lang: UiLang,
): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '—';
  return `${formatNumeric(amount, lang, 2)} ${formatCurrencyLabel(currencyCode, lang)}`;
}
