import { requestShipperApi } from '../../../shared/api/httpClient.ts';
import { shipperIndexedDb } from '../../../shared/storage/shipperIndexedDb.ts';
import type {
  CachedCargoCatalog,
  CachedGeographyCatalog,
  CachedVehiclesCatalog,
  CargoItemSuggestionCheckResult,
  CurrencyItem,
  ExternalMapCandidate,
  PublicGovernanceSync,
  PublicSpatialResolveDto,
  ShipperCatalogBundle,
} from '../types/loads.types.ts';

interface GeoSyncResponse {
  upToDate: boolean;
  versions: Record<string, number>;
  countries: CachedGeographyCatalog['countries'] | null;
  regions: CachedGeographyCatalog['regions'] | null;
  cities: CachedGeographyCatalog['cities'] | null;
  districts: CachedGeographyCatalog['districts'] | null;
  logisticsHubs: CachedGeographyCatalog['logisticsHubs'] | null;
  logisticsHubAccessPoints?: CachedGeographyCatalog['logisticsHubAccessPoints'] | null;
}

interface CargoSyncResponse {
  versions: Record<string, number>;
  fullSyncRequired: boolean;
  cargoCategories: CachedCargoCatalog['cargoCategories'] | null;
  itemTypes?: CachedCargoCatalog['itemTypes'] | null;
  measurementUnits: CachedCargoCatalog['measurementUnits'] | null;
  packagingUnits: CachedCargoCatalog['packagingUnits'] | null;
  documentTypes: CachedCargoCatalog['documentTypes'] | null;
  documentRequirementRules?: CachedCargoCatalog['documentRequirementRules'] | null;
}

interface VehiclesSyncResponse {
  versions: Record<string, number>;
  fullSyncRequired: boolean;
  presets: CachedVehiclesCatalog['presets'] | null;
  trucks: CachedVehiclesCatalog['trucks'] | null;
  bodies: CachedVehiclesCatalog['bodies'] | null;
  trailers: CachedVehiclesCatalog['trailers'] | null;
  handling?: CachedVehiclesCatalog['handling'] | null;
}

interface CurrencySyncResponse {
  version: number;
  fullSyncRequired: boolean;
  currencies: CurrencyItem[] | null;
}

async function syncGeographyCatalog(): Promise<CachedGeographyCatalog> {
  const cached =
    await shipperIndexedDb.getCachedCatalog<CachedGeographyCatalog>('GEOGRAPHY');
  const v = cached?.versions ?? {};

  const qs = new URLSearchParams({
    countriesVersion: String(v.COUNTRIES ?? 0),
    regionsVersion: String(v.REGIONS ?? 0),
    citiesVersion: String(v.CITIES ?? 0),
    districtsVersion: String(v.DISTRICTS ?? 0),
    logisticsHubsVersion: String(v.LOGISTICS_HUBS ?? 0),
    logisticsHubAccessPointsVersion: String(v.LOGISTICS_HUB_ACCESS_POINTS ?? 0),
  });

  try {
    const res = await requestShipperApi<GeoSyncResponse>(
      `/api/v1/public/catalogs/geography/sync?${qs.toString()}`,
    );

    const nextData: CachedGeographyCatalog = {
      countries: res.countries ?? cached?.data.countries ?? [],
      regions: res.regions ?? cached?.data.regions ?? [],
      cities: res.cities ?? cached?.data.cities ?? [],
      districts: res.districts ?? cached?.data.districts ?? [],
      logisticsHubs: res.logisticsHubs ?? cached?.data.logisticsHubs ?? [],
      logisticsHubAccessPoints:
        res.logisticsHubAccessPoints ??
        cached?.data.logisticsHubAccessPoints ??
        [],
    };

    if (!res.upToDate || !cached) {
      await shipperIndexedDb.putCachedCatalog({
        catalogKey: 'GEOGRAPHY',
        versions: res.versions,
        data: nextData,
        syncedAtUtc: new Date().toISOString(),
      });
    }

    return nextData;
  } catch (err) {
    if (cached) return cached.data;
    throw err;
  }
}

async function syncCargoCatalog(): Promise<CachedCargoCatalog> {
  const cached =
    await shipperIndexedDb.getCachedCatalog<CachedCargoCatalog>('CARGO');
  const v = cached?.versions ?? {};
  const missingPackaging = !cached?.data.packagingUnits?.length;
  const missingDocuments = !cached?.data.documentTypes?.length;
  const missingDocRules = !cached?.data.documentRequirementRules;
  const missingItemTypes = !cached?.data.itemTypes?.length;

  const qs = new URLSearchParams({
    cargoVersion: String(v.cargoCategories ?? 0),
    itemTypesVersion: String(missingItemTypes ? 0 : (v.cargoItemTypes ?? 0)),
    unitsVersion: String(v.measurementUnits ?? 0),
    packagingVersion: String(missingPackaging ? 0 : (v.packagingUnits ?? 0)),
    documentsVersion: String(missingDocuments || missingDocRules ? 0 : (v.documentTypes ?? 0)),
  });

  try {
    const res = await requestShipperApi<CargoSyncResponse>(
      `/api/v1/public/catalogs/cargo/sync?${qs.toString()}`,
    );

    const nextData: CachedCargoCatalog = {
      cargoCategories: res.cargoCategories ?? cached?.data.cargoCategories ?? [],
      itemTypes: res.itemTypes ?? cached?.data.itemTypes ?? [],
      measurementUnits:
        res.measurementUnits ?? cached?.data.measurementUnits ?? [],
      packagingUnits: res.packagingUnits ?? cached?.data.packagingUnits ?? [],
      documentTypes: res.documentTypes ?? cached?.data.documentTypes ?? [],
      documentRequirementRules:
        res.documentRequirementRules ?? cached?.data.documentRequirementRules ?? [],
    };

    if (
      res.fullSyncRequired ||
      !cached ||
      res.cargoCategories ||
      res.itemTypes ||
      res.measurementUnits ||
      res.packagingUnits ||
      res.documentTypes ||
      res.documentRequirementRules
    ) {
      await shipperIndexedDb.putCachedCatalog({
        catalogKey: 'CARGO',
        versions: res.versions,
        data: nextData,
        syncedAtUtc: new Date().toISOString(),
      });
    }

    return nextData;
  } catch (err) {
    if (cached) return cached.data;
    throw err;
  }
}

export function checkCargoItemSuggestionDuplicate(
  cargoCategoryId: string,
  proposedName: string,
  signal?: AbortSignal,
): Promise<CargoItemSuggestionCheckResult> {
  const qs = new URLSearchParams({ cargoCategoryId, proposedName });
  return requestShipperApi<CargoItemSuggestionCheckResult>(
    `/api/v1/catalogs/cargo-item-suggestions/check-duplicate?${qs.toString()}`,
    { signal },
  );
}

export function submitCargoItemSuggestion(payload: {
  cargoCategoryId: string;
  proposedName: string;
  shortDescription?: string | null;
  isAppeal?: boolean;
  appealJustification?: string | null;
}): Promise<CargoItemSuggestionCheckResult> {
  return requestShipperApi<CargoItemSuggestionCheckResult>(
    '/api/v1/catalogs/cargo-item-suggestions',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export function listMyCargoItemSuggestions(
  signal?: AbortSignal,
): Promise<import('../types/loads.types.ts').MyCargoItemSuggestionDto[]> {
  return requestShipperApi<
    import('../types/loads.types.ts').MyCargoItemSuggestionDto[]
  >('/api/v1/catalogs/cargo-item-suggestions/mine', { signal });
}

export function clarifyCargoItemSuggestion(
  id: string,
  payload: {
    reply: string;
    cargoCategoryId?: string | null;
    shortDescription?: string | null;
  },
): Promise<import('../types/loads.types.ts').MyCargoItemSuggestionDto> {
  return requestShipperApi<
    import('../types/loads.types.ts').MyCargoItemSuggestionDto
  >(`/api/v1/catalogs/cargo-item-suggestions/${encodeURIComponent(id)}/clarify`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function withdrawCargoItemSuggestion(id: string): Promise<boolean> {
  return requestShipperApi<boolean>(
    `/api/v1/catalogs/cargo-item-suggestions/${encodeURIComponent(id)}/withdraw`,
    { method: 'POST' },
  );
}

export interface SubmitPublicLocationSuggestionResult {
  suggestionId: string;
  isDuplicate: boolean;
  isNew: boolean;
}

export function submitPublicLocationSuggestion(payload: {
  countryId: string;
  parentRegionId: string;
  parentCityId: string | null;
  targetLevel: 'City' | 'District';
  enteredName: string;
  sampleLatitude?: number | null;
  sampleLongitude?: number | null;
  pendingParentCityName?: string | null;
  sampleLandmark?: string | null;
  clientRequestId?: string | null;
}): Promise<SubmitPublicLocationSuggestionResult> {
  return requestShipperApi<SubmitPublicLocationSuggestionResult>(
    '/api/v1/catalogs/custom-location-suggestions',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export function hideMyCargoItemSuggestion(id: string): Promise<boolean> {
  return requestShipperApi<boolean>(
    `/api/v1/catalogs/cargo-item-suggestions/${encodeURIComponent(id)}/hide`,
    { method: 'POST' },
  );
}

async function syncVehiclesCatalog(): Promise<CachedVehiclesCatalog> {
  const cached =
    await shipperIndexedDb.getCachedCatalog<CachedVehiclesCatalog>('VEHICLES');
  const v = cached?.versions ?? {};

  const qs = new URLSearchParams({
    presetsVersion: String(v.presets ?? 0),
    trucksVersion: String(v.trucks ?? 0),
    bodiesVersion: String(v.bodies ?? 0),
    trailersVersion: String(v.trailers ?? 0),
    handlingVersion: String(cached?.data.handling ? (v.handling ?? 0) : 0),
  });

  try {
    const res = await requestShipperApi<VehiclesSyncResponse>(
      `/api/v1/public/catalogs/vehicles/sync?${qs.toString()}`,
    );

    const nextData: CachedVehiclesCatalog = {
      presets: res.presets ?? cached?.data.presets ?? [],
      trucks: res.trucks ?? cached?.data.trucks ?? [],
      bodies: res.bodies ?? cached?.data.bodies ?? [],
      trailers: res.trailers ?? cached?.data.trailers ?? [],
      handling: res.handling ?? cached?.data.handling ?? [],
    };

    if (
      res.fullSyncRequired ||
      !cached ||
      res.presets ||
      res.trucks ||
      res.bodies ||
      res.trailers ||
      res.handling
    ) {
      await shipperIndexedDb.putCachedCatalog({
        catalogKey: 'VEHICLES',
        versions: res.versions,
        data: nextData,
        syncedAtUtc: new Date().toISOString(),
      });
    }

    return nextData;
  } catch (err) {
    if (cached) return cached.data;
    throw err;
  }
}

async function syncCurrenciesCatalog(): Promise<CurrencyItem[]> {
  const cached =
    await shipperIndexedDb.getCachedCatalog<CurrencyItem[]>('CURRENCIES');
  const ver = cached?.versions.currencies ?? 0;

  try {
    const res = await requestShipperApi<CurrencySyncResponse>(
      `/api/v1/public/catalogs/currencies/sync?version=${ver}`,
    );

    const nextData = res.currencies ?? cached?.data ?? [];
    if (res.fullSyncRequired || !cached) {
      await shipperIndexedDb.putCachedCatalog({
        catalogKey: 'CURRENCIES',
        versions: { currencies: res.version },
        data: nextData,
        syncedAtUtc: new Date().toISOString(),
      });
    }

    return nextData;
  } catch (err) {
    if (cached) return cached.data;
    throw err;
  }
}

async function syncGovernanceCatalog(): Promise<PublicGovernanceSync | null> {
  const cached =
    await shipperIndexedDb.getCachedCatalog<PublicGovernanceSync>('GOVERNANCE');

  try {
    const res = await requestShipperApi<PublicGovernanceSync>(
      '/api/v1/public/catalogs/governance/sync',
    );
    await shipperIndexedDb.putCachedCatalog({
      catalogKey: 'GOVERNANCE',
      versions: res.catalogVersions ?? {},
      data: res,
      syncedAtUtc: new Date().toISOString(),
    });
    return res;
  } catch {
    return cached?.data ?? null;
  }
}

const SHIPPER_CATALOG_CACHE_TTL_MS = 5 * 60 * 1000;
let cachedShipperBundle: { data: ShipperCatalogBundle; fetchedAt: number } | null = null;
let inFlightShipperBundle: Promise<ShipperCatalogBundle> | null = null;

export function clearShipperCatalogCache(): void {
  cachedShipperBundle = null;
  inFlightShipperBundle = null;
}

export async function loadShipperCatalogBundle(
  forceRefresh = false,
): Promise<ShipperCatalogBundle> {
  if (
    !forceRefresh &&
    cachedShipperBundle &&
    Date.now() - cachedShipperBundle.fetchedAt < SHIPPER_CATALOG_CACHE_TTL_MS
  ) {
    return cachedShipperBundle.data;
  }

  if (!forceRefresh && inFlightShipperBundle) {
    return await inFlightShipperBundle;
  }

  const req = (async () => {
    const [geography, cargo, vehicles, currencies, governance] = await Promise.all([
      syncGeographyCatalog(),
      syncCargoCatalog(),
      syncVehiclesCatalog(),
      syncCurrenciesCatalog(),
      syncGovernanceCatalog(),
    ]);
    const bundle: ShipperCatalogBundle = { geography, cargo, vehicles, currencies, governance };
    cachedShipperBundle = { data: bundle, fetchedAt: Date.now() };
    return bundle;
  })().finally(() => {
    if (inFlightShipperBundle === req) {
      inFlightShipperBundle = null;
    }
  });

  inFlightShipperBundle = req;
  return await req;
}

export async function resolveGeographyPin(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<PublicSpatialResolveDto> {
  const qs = new URLSearchParams({
    lat: latitude.toFixed(6),
    lng: longitude.toFixed(6),
  });
  return requestShipperApi<PublicSpatialResolveDto>(
    `/api/v1/public/catalogs/geography/resolve?${qs.toString()}`,
    { signal },
  );
}

export async function searchExternalPlaces(
  query: string,
  lang: 'ar' | 'en',
  countryIso2OrList?: string | readonly string[],
  signal?: AbortSignal,
): Promise<ExternalMapCandidate[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const params = new URLSearchParams({
    q: trimmed,
    format: 'jsonv2',
    limit: '5',
    'accept-language': lang,
  });
  const isoCodes = Array.isArray(countryIso2OrList)
    ? countryIso2OrList
        .map((c) => c.trim().toLowerCase())
        .filter((c) => c.length === 2)
    : typeof countryIso2OrList === 'string' && countryIso2OrList.trim().length > 0
      ? [countryIso2OrList.trim().toLowerCase()]
      : [];
  if (isoCodes.length > 0) {
    params.set('countrycodes', Array.from(new Set(isoCodes)).join(','));
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      { headers: { Accept: 'application/json' }, signal },
    );
    if (!res.ok) return [];
    const rows = (await res.json()) as Array<{
      place_id: number;
      display_name: string;
      lat: string;
      lon: string;
    }>;
    return rows.map((row) => ({
      id: String(row.place_id),
      label: row.display_name,
      latitude: Number(row.lat),
      longitude: Number(row.lon),
    }));
  } catch {
    return [];
  }
}
