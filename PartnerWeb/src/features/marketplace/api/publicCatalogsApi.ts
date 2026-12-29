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

/** Loads all public Administration reference catalogs needed by PartnerWeb filters & bid forms. */
export async function fetchPartnerCatalogBundle(
  actor?: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<PartnerCatalogBundle> {
  const [geo, cargoRes, vehicles, currenciesRes, governanceRes] = await Promise.all([
    syncPublicGeography(actor, signal),
    syncPublicCargo(actor, signal),
    syncPublicVehicles(actor, signal),
    syncPublicCurrencies(actor, signal),
    syncPublicGovernance(actor, signal),
  ]);

  const matchedRate = governanceRes?.commissionRates?.find(
    (r) => r.actorRoleCode === 'TransportPartner',
  );

  return {
    countries: geo.countries ?? [],
    regions: geo.regions ?? [],
    cities: geo.cities ?? [],
    districts: geo.districts ?? [],
    logisticsHubs: geo.logisticsHubs ?? [],
    cargoCategories: (cargoRes?.cargoCategories ?? []).filter(
      (c) => c.isActive && c.visibleToTransportPartner !== false,
    ),
    trucks: vehicles.trucks ?? [],
    bodies: vehicles.bodies ?? [],
    trailers: vehicles.trailers ?? [],
    currencies: (currenciesRes.currencies ?? []).filter(
      (c) => c.isActive && c.isAllowedForFreight,
    ),
    providerCommissionRate: matchedRate?.providerCommissionRate ?? 0,
  };
}
