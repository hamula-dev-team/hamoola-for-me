import { geographyApi } from '../api/geographyApi.ts';
import type {
  AnyGeographyRow,
  CityDto,
  CityFormInput,
  CountryDto,
  CountryFormInput,
  CustomLocationSuggestionDto,
  DistrictDto,
  DistrictFormInput,
  LogisticsHubDto,
  LogisticsHubFormInput,
  RegionDto,
  RegionFormInput,
} from '../types/geography.types.ts';

export type GeographySubmitPayload =
  | { level: 'countries'; payload: CountryFormInput }
  | { level: 'regions'; payload: RegionFormInput }
  | { level: 'cities'; payload: CityFormInput }
  | { level: 'districts'; payload: DistrictFormInput }
  | { level: 'logistics-hubs'; payload: LogisticsHubFormInput };

/**
 * Executes create, update, or custom-suggestion promotion against the Geography API
 * and returns any non-blocking spatial governance warning for toast display.
 */
export async function saveGeographyDrawerEntity(params: {
  result: GeographySubmitPayload;
  editingItem: AnyGeographyRow | null;
  promotingSuggestion: CustomLocationSuggestionDto | null;
}): Promise<{ spatialWarning?: string | null; createdCountryId?: string; action: 'promoted' | 'updated' | 'created' }> {
  const { result, editingItem, promotingSuggestion } = params;

  if (promotingSuggestion) {
    if (result.level === 'cities') {
      await geographyApi.promoteSuggestion(promotingSuggestion.suggestionId, {
        targetLevel: 'City',
        regionId: result.payload.regionId,
        settlementKind: result.payload.settlementKind ?? 'City',
        nameAr: result.payload.nameAr,
        nameEn: result.payload.nameEn,
        centerLatitude: Number(result.payload.centerLatitude),
        centerLongitude: Number(result.payload.centerLongitude),
        geofenceRadiusKm: Number(result.payload.geofenceRadiusKm),
        rowVersion: promotingSuggestion.rowVersion ?? null,
      });
    } else if (result.level === 'districts') {
      await geographyApi.promoteSuggestion(promotingSuggestion.suggestionId, {
        targetLevel: 'District',
        regionId: promotingSuggestion.parentRegionId,
        cityId: result.payload.cityId,
        localUnitKind: result.payload.localUnitKind ?? 'Neighborhood',
        nameAr: result.payload.nameAr,
        nameEn: result.payload.nameEn,
        centerLatitude: result.payload.centerLatitude.trim()
          ? Number(result.payload.centerLatitude)
          : null,
        centerLongitude: result.payload.centerLongitude.trim()
          ? Number(result.payload.centerLongitude)
          : null,
        geofenceRadiusKm: result.payload.geofenceRadiusKm.trim()
          ? Number(result.payload.geofenceRadiusKm)
          : null,
        rowVersion: promotingSuggestion.rowVersion ?? null,
      });
    } else if (result.level === 'logistics-hubs') {
      await geographyApi.promoteSuggestion(promotingSuggestion.suggestionId, {
        targetLevel: 'LogisticsHub',
        regionId: result.payload.regionId,
        cityId: result.payload.cityId || null,
        hubKind: result.payload.hubKind,
        nameAr: result.payload.nameAr,
        nameEn: result.payload.nameEn,
        centerLatitude: Number(result.payload.centerLatitude),
        centerLongitude: Number(result.payload.centerLongitude),
        geofenceRadiusKm: Number(result.payload.geofenceRadiusKm),
        rowVersion: promotingSuggestion.rowVersion ?? null,
      });
    }
    return { action: 'promoted' };
  }

  const action = editingItem ? 'updated' : 'created';
  switch (result.level) {
    case 'countries': {
      if (editingItem) {
        await geographyApi.updateCountry(
          (editingItem as CountryDto).countryId,
          result.payload,
          editingItem.rowVersion,
        );
      } else {
        const country = await geographyApi.createCountry(result.payload);
        return { action, createdCountryId: country.countryId };
      }
      return { action };
    }

    case 'regions': {
      if (editingItem) {
        await geographyApi.updateRegion(
          (editingItem as RegionDto).regionId,
          result.payload,
          editingItem.rowVersion,
        );
      } else {
        await geographyApi.createRegion(result.payload);
      }
      return { action };
    }

    case 'cities': {
      const saved = editingItem
        ? await geographyApi.updateCity(
            (editingItem as CityDto).cityId,
            result.payload,
            editingItem.rowVersion,
          )
        : await geographyApi.createCity(result.payload);
      return { action, spatialWarning: saved.spatialWarning };
    }

    case 'logistics-hubs': {
      const saved = editingItem
        ? await geographyApi.updateLogisticsHub(
            (editingItem as LogisticsHubDto).hubId,
            result.payload,
            editingItem.rowVersion,
          )
        : await geographyApi.createLogisticsHub(result.payload);
      return { action, spatialWarning: saved.spatialWarning };
    }

    case 'districts': {
      const saved = editingItem
        ? await geographyApi.updateDistrict(
            (editingItem as DistrictDto).districtId,
            result.payload,
            editingItem.rowVersion,
          )
        : await geographyApi.createDistrict(result.payload);
      return { action, spatialWarning: saved.spatialWarning };
    }
  }
}
