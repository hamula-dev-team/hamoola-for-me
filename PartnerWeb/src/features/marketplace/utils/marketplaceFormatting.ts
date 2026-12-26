import type {
  MarketplacePricingMode,
  MarketplaceSearchFilters,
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
  pricingMode: '' | MarketplacePricingMode;
  pickupDate: string;
  truckTypeId: string;
  bodyTypeId: string;
  trailerTypeId: string;
  currency: string;
  radiusCityId: string;
  nearLatitude: string;
  nearLongitude: string;
  radiusKm: string;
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
  pricingMode: '',
  pickupDate: '',
  truckTypeId: '',
  bodyTypeId: '',
  trailerTypeId: '',
  currency: '',
  radiusCityId: '',
  nearLatitude: '',
  nearLongitude: '',
  radiusKm: '',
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
    pricingMode: filters.pricingMode ?? '',
    pickupDate: filters.pickupDate ?? '',
    truckTypeId: filters.truckTypeId ?? '',
    bodyTypeId: filters.bodyTypeId ?? '',
    trailerTypeId: filters.trailerTypeId ?? '',
    currency: filters.currency ?? '',
    radiusCityId: filters.radiusCityId ?? '',
    nearLatitude: filters.nearLatitude === undefined ? '' : String(filters.nearLatitude),
    nearLongitude: filters.nearLongitude === undefined ? '' : String(filters.nearLongitude),
    radiusKm: filters.radiusKm === undefined ? '' : String(filters.radiusKm),
  };
}

export function formatUtcTimestamp(
  iso: string | null | undefined,
  lang: UiLang,
): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'ar-SA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatNumeric(
  value: number | null | undefined,
  lang: UiLang,
  maxFractionDigits = 2,
): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ar-EG', {
    maximumFractionDigits: maxFractionDigits,
  }).format(value);
}

export function formatMoneyAmount(
  amount: number | null | undefined,
  currencyCode: string,
  lang: UiLang,
): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '—';
  return `${formatNumeric(amount, lang, 2)} ${currencyCode}`;
}
