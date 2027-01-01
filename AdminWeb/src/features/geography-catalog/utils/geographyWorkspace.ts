import { geographyApi } from '../api/geographyApi.ts';
import type { AnyGeographyRow, CustomLocationSuggestionDto } from '../types/geography.types.ts';

export type GeographyWorkspaceLevel = 'cities' | 'districts' | 'logistics-hubs';
export interface GeographyWorkspaceRequest {
  level: GeographyWorkspaceLevel;
  countryId: string;
  regionId?: string;
  cityId?: string;
  editId?: string;
  suggestionId?: string;
}

const keys = ['geoWorkspace', 'geoCountry', 'geoRegion', 'geoCity', 'geoEdit', 'geoSuggestion'] as const;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isGeographyWorkspaceLevel(level: string): level is GeographyWorkspaceLevel {
  return level === 'cities' || level === 'districts' || level === 'logistics-hubs';
}

export function workspaceSearch(search: string, request?: GeographyWorkspaceRequest): string {
  const params = new URLSearchParams(search);
  keys.forEach((key) => params.delete(key));
  if (request) {
    const values = [request.level, request.countryId, request.regionId, request.cityId, request.editId, request.suggestionId];
    keys.forEach((key, index) => { if (values[index]) params.set(key, values[index]!); });
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

export function readWorkspaceRequest(search: string): GeographyWorkspaceRequest | null {
  const params = new URLSearchParams(search);
  const level = params.get('geoWorkspace');
  if (!level || !isGeographyWorkspaceLevel(level)) return null;
  return {
    level, countryId: params.get('geoCountry') ?? '', regionId: params.get('geoRegion') ?? undefined,
    cityId: params.get('geoCity') ?? undefined, editId: params.get('geoEdit') ?? undefined,
    suggestionId: params.get('geoSuggestion') ?? undefined,
  };
}

/** Resolve identifiers from the URL against the catalog before displaying an editable form. */
export async function loadGeographyWorkspace(request: GeographyWorkspaceRequest) {
  const { level, countryId, regionId, cityId, editId, suggestionId } = request;
  if (![countryId, regionId, cityId, editId, suggestionId].filter((id): id is string => Boolean(id)).every((id) => uuid.test(id))
    || !countryId || (editId && suggestionId)) throw new Error('Invalid workspace');
  const [countries, countryRegions, countryCities, countryHubs, suggestions] = await Promise.all([
    geographyApi.listCountries(), geographyApi.listRegions(countryId), geographyApi.listCitiesByCountry(countryId),
    geographyApi.listLogisticsHubsByCountry(countryId),
    suggestionId ? geographyApi.listCustomSuggestions({ countryId, status: 'Pending' }) : Promise.resolve([]),
  ]);
  const country = countries.find((item) => item.countryId === countryId);
  const region = countryRegions.find((item) => item.regionId === regionId);
  const city = countryCities.find((item) => item.cityId === cityId);
  const suggestion = suggestions.find((item): item is CustomLocationSuggestionDto => item.suggestionId === suggestionId);
  const cityMatchesRegion =
    !city || !regionId || city.regionId === regionId || (Boolean(region?.parentRegionId) && city.regionId === region?.parentRegionId);
  if (!country || (regionId && !region) || (cityId && !city) || (suggestionId && !suggestion)
    || !cityMatchesRegion) throw new Error('Invalid workspace');
  const effectiveDistrictCityId = city?.cityId ?? suggestion?.parentCityId ?? null;
  const districts = level === 'districts' && effectiveDistrictCityId ? await geographyApi.listDistricts(effectiveDistrictCityId) : [];
  const rows: AnyGeographyRow[] = level === 'cities' ? countryCities : level === 'districts' ? districts : countryHubs;
  const editingItem = editId ? rows.find((row) =>
    ('cityId' in row && 'settlementKind' in row && row.cityId === editId)
    || ('districtId' in row && row.districtId === editId) || ('hubId' in row && row.hubId === editId),
  ) ?? null : null;
  if (editId && !editingItem) throw new Error('Invalid workspace');
  const targetKind = level === 'cities' ? 'City' : level === 'districts' ? 'District' : 'LogisticsHub';
  if (suggestion && (suggestion.targetLevel !== targetKind || suggestion.parentRegionId !== regionId
    || (level === 'districts' && suggestion.parentCityId !== null && suggestion.parentCityId !== (cityId ?? null)))) {
    throw new Error('Invalid workspace');
  }
  if (editingItem && 'regionId' in editingItem && editingItem.regionId !== regionId) throw new Error('Invalid workspace');
  if (editingItem && 'districtId' in editingItem && editingItem.cityId !== cityId) throw new Error('Invalid workspace');
  if (level === 'districts' && !city && !suggestion) throw new Error('Invalid workspace');
  const scopedRows = regionId && level !== 'districts'
    ? rows.filter((row) => 'regionId' in row && row.regionId === regionId) : rows;
  const nextSortOrder = scopedRows.reduce((max, row) => Math.max(max, row.sortOrder), 0) + 1;
  return { country, region: region ?? null, city: city ?? null, countryRegions, countryCities, countryHubs, districts, editingItem, suggestion: suggestion ?? null, nextSortOrder };
}
