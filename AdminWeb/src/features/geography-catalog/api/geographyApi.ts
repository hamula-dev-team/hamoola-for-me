import { createApiClient } from '../../../shared/api/httpClient.ts';
import type {
  ArchiveCustomSuggestionRequest,
  BoundaryDraftBatchSummaryDto,
  BoundaryDraftDetailDto,
  BoundaryPreviewGeoJsonDto,
  BoundaryRevisionHistoryDto,
  CityDto,
  CityFormInput,
  CountryDto,
  CountryFormInput,
  CustomLocationSuggestionDto,
  CustomSuggestionStatus,
  DistrictDto,
  DistrictFormInput,
  FetchBoundaryDraftRequest,
  FetchCountryBoundaryDraftRequest,
  FetchBoundaryDraftResponse,
  GeographyCoverageSummaryDto,
  GeographyLevel,
  GeographyVersionsMap,
  GeoSourceCoverageRuleDto,
  GeoSourcesOverviewDto,
  LogisticsHubDto,
  LogisticsHubAccessPointDto,
  LogisticsHubAccessPointFormInput,
  LogisticsHubFormInput,
  LogisticsHubKind,
  MergeCustomSuggestionRequest,
  PromoteCustomSuggestionRequest,
  RegionDto,
  RegionFormInput,
  RevisionCompareGeoJsonDto,
  SpatialValidatePreviewRequest,
  SpatialValidatePreviewResponse,
  UpdateCoverageRuleRequest,
  VerificationStatus,
} from '../types/geography.types.ts';

const requestGeoJson = createApiClient('/api/v1/admin/catalogs/geography');

/** HTTP client wrapper for Administration Geography v1 catalog endpoints. */
export const geographyApi = {
  getVersions(): Promise<GeographyVersionsMap> {
    return requestGeoJson<GeographyVersionsMap>('/versions');
  },

  getCoverageSummary(): Promise<GeographyCoverageSummaryDto> {
    return requestGeoJson<GeographyCoverageSummaryDto>('/coverage-summary');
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
    rowVersion?: string,
  ): Promise<CountryDto> {
    return requestGeoJson<CountryDto>(`/countries/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...payload, rowVersion }),
    });
  },

  listRegions(
    countryId: string,
    options?: { adminLevel?: 1 | 2; parentRegionId?: string },
  ): Promise<RegionDto[]> {
    const query = new URLSearchParams();
    if (options?.adminLevel) query.set('adminLevel', String(options.adminLevel));
    if (options?.parentRegionId) query.set('parentRegionId', options.parentRegionId);
    const qs = query.toString();
    return requestGeoJson<RegionDto[]>(
      `/countries/${countryId}/regions${qs ? `?${qs}` : ''}`,
    );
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
    rowVersion?: string,
  ): Promise<RegionDto> {
    return requestGeoJson<RegionDto>(`/regions/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...payload, rowVersion }),
    });
  },

  listCities(regionId: string): Promise<CityDto[]> {
    return requestGeoJson<CityDto[]>(`/regions/${regionId}/cities`);
  },
  listCitiesByCountry(
    countryId: string,
    params?: { regionId?: string; excludeOtherOption?: boolean },
  ): Promise<CityDto[]> {
    const q = new URLSearchParams();
    if (params?.regionId) q.set('regionId', params.regionId);
    if (params?.excludeOtherOption) q.set('excludeOtherOption', 'true');
    const qs = q.toString();
    return requestGeoJson<CityDto[]>(`/countries/${countryId}/cities${qs ? `?${qs}` : ''}`);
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
    rowVersion?: string,
  ): Promise<CityDto> {
    return requestGeoJson<CityDto>(`/cities/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...payload,
        centerLatitude: Number(payload.centerLatitude),
        centerLongitude: Number(payload.centerLongitude),
        geofenceRadiusKm: Number(payload.geofenceRadiusKm),
        rowVersion,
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
    rowVersion?: string,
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
        rowVersion,
      }),
    });
  },

  listLogisticsHubs(
    regionId: string,
    hubKind?: LogisticsHubKind,
  ): Promise<LogisticsHubDto[]> {
    const qs = hubKind ? `?hubKind=${encodeURIComponent(hubKind)}` : '';
    return requestGeoJson<LogisticsHubDto[]>(
      `/regions/${regionId}/logistics-hubs${qs}`,
    );
  },
  listLogisticsHubsByCountry(
    countryId: string,
    params?: { regionId?: string; hubKind?: LogisticsHubKind },
  ): Promise<LogisticsHubDto[]> {
    const q = new URLSearchParams();
    if (params?.regionId) q.set('regionId', params.regionId);
    if (params?.hubKind) q.set('hubKind', params.hubKind);
    const qs = q.toString();
    return requestGeoJson<LogisticsHubDto[]>(
      `/countries/${countryId}/logistics-hubs${qs ? `?${qs}` : ''}`,
    );
  },
  createLogisticsHub(payload: LogisticsHubFormInput): Promise<LogisticsHubDto> {
    return requestGeoJson<LogisticsHubDto>('/logistics-hubs', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        cityId: payload.cityId || null,
        centerLatitude: Number(payload.centerLatitude),
        centerLongitude: Number(payload.centerLongitude),
        geofenceRadiusKm: Number(payload.geofenceRadiusKm),
      }),
    });
  },
  updateLogisticsHub(
    id: string,
    payload: LogisticsHubFormInput,
    rowVersion?: string,
  ): Promise<LogisticsHubDto> {
    return requestGeoJson<LogisticsHubDto>(`/logistics-hubs/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...payload,
        cityId: payload.cityId || null,
        centerLatitude: Number(payload.centerLatitude),
        centerLongitude: Number(payload.centerLongitude),
        geofenceRadiusKm: Number(payload.geofenceRadiusKm),
        rowVersion,
      }),
    });
  },

  previewSpatialValidation(
    payload: SpatialValidatePreviewRequest,
    signal?: AbortSignal,
  ): Promise<SpatialValidatePreviewResponse> {
    return requestGeoJson<SpatialValidatePreviewResponse>(
      '/spatial/validate-preview',
      {
        method: 'POST',
        body: JSON.stringify(payload),
        signal,
      },
    );
  },

  getBoundaryGeoJson(
    targetLevel: 'country' | 'region',
    targetId: string,
    signal?: AbortSignal,
  ): Promise<BoundaryPreviewGeoJsonDto> {
    return requestGeoJson<BoundaryPreviewGeoJsonDto>(
      `/boundaries/${targetLevel}/${targetId}/geojson`,
      { signal },
    );
  },

  toggleActive(
    level: GeographyLevel,
    id: string,
    isActive: boolean,
    rowVersion?: string,
  ): Promise<void> {
    return requestGeoJson<void>(`/${level}/${id}/active`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive, rowVersion }),
    });
  },

  verifyItem(
    level: GeographyLevel,
    id: string,
    verificationStatus: VerificationStatus,
    verificationNotes?: string | null,
    rowVersion?: string,
  ): Promise<void> {
    return requestGeoJson<void>(`/${level}/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verificationStatus, verificationNotes, rowVersion }),
    });
  },

  listAccessPoints(hubId: string): Promise<LogisticsHubAccessPointDto[]> {
    return requestGeoJson<LogisticsHubAccessPointDto[]>(
      `/logistics-hubs/${hubId}/access-points`,
    );
  },
  createAccessPoint(
    hubId: string,
    payload: LogisticsHubAccessPointFormInput,
  ): Promise<LogisticsHubAccessPointDto> {
    return requestGeoJson<LogisticsHubAccessPointDto>(
      `/logistics-hubs/${hubId}/access-points`,
      {
        method: 'POST',
        body: JSON.stringify({
          ...payload,
          latitude: Number(payload.latitude),
          longitude: Number(payload.longitude),
        }),
      },
    );
  },
  updateAccessPoint(
    hubId: string,
    accessPointId: string,
    payload: LogisticsHubAccessPointFormInput,
  ): Promise<LogisticsHubAccessPointDto> {
    return requestGeoJson<LogisticsHubAccessPointDto>(
      `/logistics-hubs/${hubId}/access-points/${accessPointId}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          ...payload,
          latitude: Number(payload.latitude),
          longitude: Number(payload.longitude),
        }),
      },
    );
  },
  setPrimaryAccessPoint(
    hubId: string,
    accessPointId: string,
  ): Promise<LogisticsHubAccessPointDto> {
    return requestGeoJson<LogisticsHubAccessPointDto>(
      `/logistics-hubs/${hubId}/access-points/${accessPointId}/primary`,
      { method: 'PATCH' },
    );
  },
  toggleAccessPointActive(
    hubId: string,
    accessPointId: string,
    isActive: boolean,
    rowVersion?: string,
  ): Promise<LogisticsHubAccessPointDto> {
    return requestGeoJson<LogisticsHubAccessPointDto>(
      `/logistics-hubs/${hubId}/access-points/${accessPointId}/active`,
      { method: 'PATCH', body: JSON.stringify({ isActive, rowVersion }) },
    );
  },
  verifyAccessPoint(
    hubId: string,
    accessPointId: string,
    verificationStatus: VerificationStatus,
    verificationNotes?: string | null,
    rowVersion?: string,
  ): Promise<LogisticsHubAccessPointDto> {
    return requestGeoJson<LogisticsHubAccessPointDto>(
      `/logistics-hubs/${hubId}/access-points/${accessPointId}/verify`,
      {
        method: 'PATCH',
        body: JSON.stringify({ verificationStatus, verificationNotes, rowVersion }),
      },
    );
  },

  reorder(level: GeographyLevel, orderedIds: string[]): Promise<void> {
    return requestGeoJson<void>(`/${level}/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ orderedIds }),
    });
  },

  listCustomSuggestions(params?: {
    status?: CustomSuggestionStatus;
    countryId?: string;
  }): Promise<CustomLocationSuggestionDto[]> {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.countryId) query.set('countryId', params.countryId);
    const qs = query.toString();
    return requestGeoJson<CustomLocationSuggestionDto[]>(
      `/custom-suggestions${qs ? `?${qs}` : ''}`,
    );
  },

  promoteSuggestion(
    id: string,
    payload: PromoteCustomSuggestionRequest,
  ): Promise<CustomLocationSuggestionDto> {
    return requestGeoJson<CustomLocationSuggestionDto>(
      `/custom-suggestions/${id}/promote`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  mergeSuggestion(
    id: string,
    payload: MergeCustomSuggestionRequest,
  ): Promise<CustomLocationSuggestionDto> {
    return requestGeoJson<CustomLocationSuggestionDto>(
      `/custom-suggestions/${id}/merge`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  archiveSuggestion(
    id: string,
    payload: ArchiveCustomSuggestionRequest,
  ): Promise<CustomLocationSuggestionDto> {
    return requestGeoJson<CustomLocationSuggestionDto>(
      `/custom-suggestions/${id}/archive`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
  },

  reopenSuggestion(
    id: string,
    rowVersion?: string | null,
  ): Promise<CustomLocationSuggestionDto> {
    return requestGeoJson<CustomLocationSuggestionDto>(
      `/custom-suggestions/${id}/reopen`,
      {
        method: 'PATCH',
        body: JSON.stringify({ rowVersion: rowVersion ?? null }),
      },
    );
  },

  getSourcesOverview(): Promise<GeoSourcesOverviewDto> {
    return requestGeoJson<GeoSourcesOverviewDto>('/sources');
  },

  updateCoverageRule(
    sourceId: string,
    ruleId: string,
    payload: UpdateCoverageRuleRequest,
  ): Promise<GeoSourceCoverageRuleDto> {
    return requestGeoJson<GeoSourceCoverageRuleDto>(
      `/sources/${sourceId}/rules/${ruleId}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    );
  },

  fetchBoundaryDraft(
    payload: FetchBoundaryDraftRequest,
  ): Promise<FetchBoundaryDraftResponse> {
    return requestGeoJson<FetchBoundaryDraftResponse>('/boundaries/fetch-draft', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  fetchCountryBoundaryDraft(payload: FetchCountryBoundaryDraftRequest): Promise<FetchBoundaryDraftResponse> {
    return requestGeoJson<FetchBoundaryDraftResponse>('/boundaries/fetch-country-draft', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listBoundaryDrafts(params?: {
    countryId?: string;
    status?: string;
  }): Promise<BoundaryDraftBatchSummaryDto[]> {
    const query = new URLSearchParams();
    if (params?.countryId) query.set('countryId', params.countryId);
    if (params?.status) query.set('status', params.status);
    const qs = query.toString();
    return requestGeoJson<BoundaryDraftBatchSummaryDto[]>(
      `/boundaries/drafts${qs ? `?${qs}` : ''}`,
    );
  },

  getBoundaryDraftDetail(batchId: string): Promise<BoundaryDraftDetailDto> {
    return requestGeoJson<BoundaryDraftDetailDto>(`/boundaries/drafts/${batchId}`);
  },

  getRevisionCompareGeoJson(
    revisionId: string,
    signal?: AbortSignal,
  ): Promise<RevisionCompareGeoJsonDto> {
    return requestGeoJson<RevisionCompareGeoJsonDto>(
      `/boundaries/revisions/${revisionId}/compare-geojson`,
      { signal },
    );
  },

  approveBoundaryDraft(
    batchId: string,
    payload: {
      revisionIds?: string[];
      expectedTargetRowVersion?: string;
      confirmLegalException: boolean;
      reason: string;
    },
  ): Promise<number> {
    return requestGeoJson<number>(`/boundaries/drafts/${batchId}/approve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  rejectBoundaryDraft(batchId: string, reason: string): Promise<number> {
    return requestGeoJson<number>(`/boundaries/drafts/${batchId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  listEntityBoundaryRevisions(
    targetLevel: 'Country' | 'Region',
    targetId: string,
  ): Promise<BoundaryRevisionHistoryDto[]> {
    return requestGeoJson<BoundaryRevisionHistoryDto[]>(
      `/boundaries/${targetLevel}/${targetId}/revisions`,
    );
  },

  restoreBoundaryRevision(
    targetLevel: 'Country' | 'Region',
    targetId: string,
    revisionId: string,
    payload: { expectedTargetRowVersion?: string; reason: string },
  ): Promise<string> {
    return requestGeoJson<string>(
      `/boundaries/${targetLevel}/${targetId}/revisions/${revisionId}/restore`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },
};
