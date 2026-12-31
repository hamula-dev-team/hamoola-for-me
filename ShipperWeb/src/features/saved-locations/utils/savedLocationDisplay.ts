import type {
  SyncCityItem,
  SyncDistrictItem,
  SyncLogisticsHubAccessPointItem,
  SyncLogisticsHubItem,
  SyncRegionItem,
} from '../../loads/types/loads.types.ts';
import type { SavedLocationDto } from '../types/savedLocations.types.ts';

export interface SavedLocationGeoLookups {
  regionById: ReadonlyMap<string, SyncRegionItem>;
  cityById: ReadonlyMap<string, SyncCityItem>;
  districtById: ReadonlyMap<string, SyncDistrictItem>;
  hubById: ReadonlyMap<string, SyncLogisticsHubItem>;
  accessPointById: ReadonlyMap<string, SyncLogisticsHubAccessPointItem>;
}

export function resolveSavedLocationAreaLabel(
  item: SavedLocationDto,
  lookups: SavedLocationGeoLookups,
  lang: 'ar' | 'en',
): string {
  const parts: string[] = [];

  if (item.regionId) {
    const region = lookups.regionById.get(item.regionId);
    if (region) {
      const parent = region.parentRegionId
        ? lookups.regionById.get(region.parentRegionId)
        : null;
      if (parent) {
        parts.push(lang === 'en' ? parent.nameEn : parent.nameAr);
      }
      const regionName = lang === 'en' ? region.nameEn : region.nameAr;
      if (!parts.includes(regionName)) parts.push(regionName);
    }
  }

  if (item.cityId) {
    const city = lookups.cityById.get(item.cityId);
    if (city) {
      const cityName = lang === 'en' ? city.nameEn : city.nameAr;
      if (!parts.includes(cityName)) parts.push(cityName);
    }
  } else if (item.customCityName?.trim()) {
    parts.push(item.customCityName.trim());
  }

  if (item.logisticsHubId) {
    const hub = lookups.hubById.get(item.logisticsHubId);
    if (hub) {
      parts.push(lang === 'en' ? hub.nameEn : hub.nameAr);
    }
  }

  return parts.join(' · ') || '—';
}

export function resolveSavedLocationDistrictLabel(
  item: SavedLocationDto,
  lookups: SavedLocationGeoLookups,
  lang: 'ar' | 'en',
): string | null {
  if (item.districtId) {
    const district = lookups.districtById.get(item.districtId);
    if (district) {
      return lang === 'en' ? district.nameEn : district.nameAr;
    }
  }
  return item.customDistrictName?.trim() || null;
}

export function resolveSavedLocationAccessPointLabel(
  item: SavedLocationDto,
  lookups: SavedLocationGeoLookups,
  lang: 'ar' | 'en',
): string | null {
  if (!item.logisticsHubAccessPointId) return null;
  const accessPoint = lookups.accessPointById.get(
    item.logisticsHubAccessPointId,
  );
  if (!accessPoint) return null;
  return lang === 'en' ? accessPoint.nameEn : accessPoint.nameAr;
}

export function resolveSavedLocationContactParts(item: SavedLocationDto): {
  name: string | null;
  phone: string | null;
  hasAny: boolean;
} {
  const name = item.contactName?.trim() || null;
  const phone = item.contactPhone?.trim() || null;
  return { name, phone, hasAny: Boolean(name || phone) };
}

export function formatSavedLocationDate(
  iso: string | null,
  lang: 'ar' | 'en',
): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ar-YE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}
