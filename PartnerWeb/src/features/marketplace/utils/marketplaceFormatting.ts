import type {
  MarketplacePricingMode,
  SnapshotStopPayload,
} from '../types/marketplace.types.ts';

export type UiLang = 'ar' | 'en';

export interface MarketplaceFilterDraft {
  originRegionId: string;
  originCityId: string;
  originHubId: string;
  destinationRegionId: string;
  destinationCityId: string;
  destinationHubId: string;
  pricingMode: '' | MarketplacePricingMode;
  truckTypeId: string;
  currency: string;
  nearLatitude: string;
  nearLongitude: string;
  radiusKm: string;
}

export const EMPTY_FILTER_DRAFT: MarketplaceFilterDraft = {
  originRegionId: '',
  originCityId: '',
  originHubId: '',
  destinationRegionId: '',
  destinationCityId: '',
  destinationHubId: '',
  pricingMode: '',
  truckTypeId: '',
  currency: '',
  nearLatitude: '',
  nearLongitude: '',
  radiusKm: '',
};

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

export function resolveSnapshotStopTitle(
  stop: SnapshotStopPayload | undefined,
  lang: UiLang,
): string {
  if (!stop) return '—';
  const primary =
    lang === 'en'
      ? (stop.publicDisplayNameEn ??
        stop.hubNameEn ??
        stop.customCityName ??
        stop.cityNameEn ??
        stop.regionNameEn)
      : (stop.publicDisplayNameAr ??
        stop.hubNameAr ??
        stop.customCityName ??
        stop.cityNameAr ??
        stop.regionNameAr);

  const region = lang === 'en' ? stop.regionNameEn : stop.regionNameAr;
  if (primary && region && primary !== region) {
    return `${primary} — ${region}`;
  }
  return primary || region || '—';
}
