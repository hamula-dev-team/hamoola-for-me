import { CatalogApiError } from '../../cargo-catalogs/api/cargoCatalogsApi.ts';
import type {
  CityDto,
  CityFormInput,
  CountryDto,
  CountryFormInput,
  CustomLocationSuggestionDto,
  DistrictDto,
  DistrictFormInput,
  GeographyLevel,
  GeographyVersionsMap,
  RegionDto,
  RegionFormInput,
} from '../types/geography.types.ts';

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

const API_BASE = '/api/v1/admin/catalogs/geography';

async function requestGeoJson<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new CatalogApiError('apiUnavailable');
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new CatalogApiError('apiUnavailable');
  }

  let body: ApiEnvelope<T> | T;
  try {
    body = (await response.json()) as ApiEnvelope<T> | T;
  } catch {
    throw new CatalogApiError('apiUnavailable');
  }

  if (!response.ok) {
    if (response.status === 401) throw new CatalogApiError('unauthorized');
    if (response.status === 403) throw new CatalogApiError('forbidden');
    if (response.status === 409) throw new CatalogApiError('conflict');
    if (response.status === 400 || response.status === 422) {
      const msg =
        typeof body === 'object' && body && 'message' in body
          ? body.message
          : undefined;
      throw new CatalogApiError('validation', msg);
    }
    throw new CatalogApiError('serverError');
  }

  if (
    typeof body === 'object' &&
    body !== null &&
    'data' in body &&
    body.data !== undefined
  ) {
    return body.data;
  }
  return body as T;
}

export const geographyApi = {
  getVersions(): Promise<GeographyVersionsMap> {
    return requestGeoJson<GeographyVersionsMap>('/versions');
  },

  listCountries(): Promise<CountryDto[]> {
    return requestGeoJson<CountryDto[]>('/countries');
  },
  createCountry(payload: CountryFormInput): Promise<CountryDto> {
    return requestGeoJson<CountryDto>('/countries', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateCountry(
    id: string,
    payload: CountryFormInput,
    xmin?: string,
  ): Promise<CountryDto> {
    return requestGeoJson<CountryDto>(`/countries/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...payload, xmin }),
    });
  },

  listRegions(countryId: string): Promise<RegionDto[]> {
    return requestGeoJson<RegionDto[]>(`/countries/${countryId}/regions`);
  },
  createRegion(payload: RegionFormInput): Promise<RegionDto> {
    return requestGeoJson<RegionDto>('/regions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateRegion(
    id: string,
    payload: RegionFormInput,
    xmin?: string,
  ): Promise<RegionDto> {
    return requestGeoJson<RegionDto>(`/regions/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...payload, xmin }),
    });
  },

  listCities(regionId: string): Promise<CityDto[]> {
    return requestGeoJson<CityDto[]>(`/regions/${regionId}/cities`);
  },
  createCity(payload: CityFormInput): Promise<CityDto> {
    return requestGeoJson<CityDto>('/cities', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        centerLatitude: Number(payload.centerLatitude),
        centerLongitude: Number(payload.centerLongitude),
        geofenceRadiusKm: Number(payload.geofenceRadiusKm),
      }),
    });
  },
  updateCity(
    id: string,
    payload: CityFormInput,
    xmin?: string,
  ): Promise<CityDto> {
    return requestGeoJson<CityDto>(`/cities/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...payload,
        centerLatitude: Number(payload.centerLatitude),
        centerLongitude: Number(payload.centerLongitude),
        geofenceRadiusKm: Number(payload.geofenceRadiusKm),
        xmin,
      }),
    });
  },

  listDistricts(cityId: string): Promise<DistrictDto[]> {
    return requestGeoJson<DistrictDto[]>(`/cities/${cityId}/districts`);
  },
  createDistrict(payload: DistrictFormInput): Promise<DistrictDto> {
    return requestGeoJson<DistrictDto>('/districts', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        centerLatitude: payload.centerLatitude.trim()
          ? Number(payload.centerLatitude)
          : null,
        centerLongitude: payload.centerLongitude.trim()
          ? Number(payload.centerLongitude)
          : null,
        geofenceRadiusKm: payload.geofenceRadiusKm.trim()
          ? Number(payload.geofenceRadiusKm)
          : null,
      }),
    });
  },
  updateDistrict(
    id: string,
    payload: DistrictFormInput,
    xmin?: string,
  ): Promise<DistrictDto> {
    return requestGeoJson<DistrictDto>(`/districts/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...payload,
        centerLatitude: payload.centerLatitude.trim()
          ? Number(payload.centerLatitude)
          : null,
        centerLongitude: payload.centerLongitude.trim()
          ? Number(payload.centerLongitude)
          : null,
        geofenceRadiusKm: payload.geofenceRadiusKm.trim()
          ? Number(payload.geofenceRadiusKm)
          : null,
        xmin,
      }),
    });
  },

  toggleActive(
    level: GeographyLevel,
    id: string,
    isActive: boolean,
    xmin?: string,
  ): Promise<void> {
    return requestGeoJson<void>(`/${level}/${id}/active`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive, xmin }),
    });
  },

  reorder(level: GeographyLevel, orderedIds: string[]): Promise<void> {
    return requestGeoJson<void>(`/${level}/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ orderedIds }),
    });
  },

  listCustomSuggestions(): Promise<CustomLocationSuggestionDto[]> {
    return requestGeoJson<CustomLocationSuggestionDto[]>(
      '/custom-suggestions',
    );
  },

  archiveSuggestion(suggestionId: string): Promise<void> {
    return requestGeoJson<void>(
      `/custom-suggestions/${suggestionId}/archive`,
      { method: 'PATCH' },
    );
  },
};
