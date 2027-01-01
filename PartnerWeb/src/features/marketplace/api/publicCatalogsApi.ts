import {
  requestPartnerApi,
  type PartnerActorHeadersContext,
} from '../../../shared/api/httpClient.ts';
import type {
  GeographySyncResponseDto,
  PartnerCatalogBundle,
  PublicCargoCatalogSyncResponse,
  PublicCurrenciesSyncResponse,
  PublicGovernanceSyncResponse,
  PublicVehicleCatalogSyncResponse,
} from '../types/catalogs.types.ts';

/** Fetches active & Verified geographic hierarchy catalogs (countries, regions, cities, hubs). */
export async function syncPublicGeography(
  actor?: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<GeographySyncResponseDto> {
  return await requestPartnerApi<GeographySyncResponseDto>(
    '/api/v1/public/catalogs/geography/sync?countriesVersion=0&regionsVersion=0&citiesVersion=0&districtsVersion=0&logisticsHubsVersion=0',
    { method: 'GET', signal },
    actor,
  );
}

/** Fetches active vehicle catalogs (truck types, body types, trailer types, presets, handling). */
export async function syncPublicVehicles(
  actor?: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<PublicVehicleCatalogSyncResponse> {
  return await requestPartnerApi<PublicVehicleCatalogSyncResponse>(
    '/api/v1/public/catalogs/vehicles/sync?presetsVersion=0&trucksVersion=0&bodiesVersion=0&trailersVersion=0&handlingVersion=0',
    { method: 'GET', signal },
    actor,
  );
}

/** Fetches active platform currencies and freight minimum limits. */
export async function syncPublicCurrencies(
  actor?: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<PublicCurrenciesSyncResponse> {
  return await requestPartnerApi<PublicCurrenciesSyncResponse>(
    '/api/v1/public/catalogs/currencies/sync?currenciesVersion=0',
    { method: 'GET', signal },
    actor,
  );
}

/** Fetches active governance commission rates for live pre-commitment disclosures. */
export async function syncPublicGovernance(
  actor?: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<PublicGovernanceSyncResponse | null> {
  try {
    return await requestPartnerApi<PublicGovernanceSyncResponse>(
      '/api/v1/public/catalogs/governance/sync',
      { method: 'GET', signal },
      actor,
    );
  } catch {
    return null;
  }
}

/** Fetches active cargo categories for marketplace search filtering. */
export async function syncPublicCargo(
  actor?: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<PublicCargoCatalogSyncResponse | null> {
  try {
    return await requestPartnerApi<PublicCargoCatalogSyncResponse>(
      '/api/v1/public/catalogs/cargo/sync?cargoVersion=0&unitsVersion=0&packagingVersion=0&documentsVersion=0&itemTypesVersion=0',
      { method: 'GET', signal },
      actor,
    );
  } catch {
    return null;
  }
}

const PARTNER_CATALOG_CACHE_TTL_MS = 5 * 60 * 1000;
let cachedCatalogBundle: { data: PartnerCatalogBundle; fetchedAt: number } | null = null;
let inFlightCatalogBundle: Promise<PartnerCatalogBundle> | null = null;

export function clearPartnerCatalogCache(): void {
  cachedCatalogBundle = null;
  inFlightCatalogBundle = null;
}

/** Loads all public Administration reference catalogs needed by PartnerWeb filters & bid forms (session-cached). */
export async function fetchPartnerCatalogBundle(
  actor?: PartnerActorHeadersContext,
  _signal?: AbortSignal,
  forceRefresh = false,
): Promise<PartnerCatalogBundle> {
  if (
    !forceRefresh &&
    cachedCatalogBundle &&
    Date.now() - cachedCatalogBundle.fetchedAt < PARTNER_CATALOG_CACHE_TTL_MS
  ) {
    return cachedCatalogBundle.data;
  }

  if (!forceRefresh && inFlightCatalogBundle) {
    return await inFlightCatalogBundle;
  }

  // Intentionally do not bind a single component's ephemeral AbortSignal to the shared
  // singleton catalog request so React StrictMode unmount/remount never aborts the cache fill.
  const req = (async () => {
    const [geo, cargoRes, vehicles, currenciesRes, governanceRes] = await Promise.all([
      syncPublicGeography(actor),
      syncPublicCargo(actor),
      syncPublicVehicles(actor),
      syncPublicCurrencies(actor),
      syncPublicGovernance(actor),
    ]);

    const matchedRate = governanceRes?.commissionRates?.find(
      (r) => r.actorRoleCode === 'TransportPartner',
    );

    const bundle: PartnerCatalogBundle = {
      countries: geo.countries ?? [],
      regions: geo.regions ?? [],
      cities: geo.cities ?? [],
      districts: geo.districts ?? [],
      logisticsHubs: geo.logisticsHubs ?? [],
      cargoCategories: (cargoRes?.cargoCategories ?? []).filter(
        (c) => c.isActive && c.visibleToTransportPartner !== false,
      ),
      packagingUnits: (cargoRes?.packagingUnits ?? []).filter((p) => p.isActive),
      measurementUnits: (cargoRes?.measurementUnits ?? []).filter((u) => u.isActive),
      documentTypes: (cargoRes?.documentTypes ?? []).filter((d) => d.isActive),
      presets: (vehicles.presets ?? []).filter((p) => p.isActive),
      trucks: vehicles.trucks ?? [],
      bodies: vehicles.bodies ?? [],
      trailers: vehicles.trailers ?? [],
      handling: (vehicles.handling ?? []).filter((h) => h.isActive),
      currencies: (currenciesRes.currencies ?? []).filter(
        (c) => c.isActive && c.isAllowedForFreight,
      ),
      audiencePolicies: governanceRes?.audiencePolicies ?? [],
      providerCommissionRate:
        typeof matchedRate?.providerCommissionRate === 'number' &&
        Number.isFinite(matchedRate.providerCommissionRate)
          ? matchedRate.providerCommissionRate
          : null,
      attachmentLimits: {
        maxPhotos: governanceRes?.limits?.maxCargoPhotosPerLoad ?? 6,
        maxDocs: governanceRes?.limits?.maxSupportingDocsPerLoad ?? 5,
        maxPhotoSizeMb: governanceRes?.limits?.maxCargoPhotoSizeMb ?? 10,
        maxDocSizeMb: governanceRes?.limits?.maxSupportingDocSizeMb ?? 25,
      },
    };

    cachedCatalogBundle = { data: bundle, fetchedAt: Date.now() };
    return bundle;
  })().finally(() => {
    if (inFlightCatalogBundle === req) {
      inFlightCatalogBundle = null;
    }
  });

  inFlightCatalogBundle = req;
  return await req;
}
