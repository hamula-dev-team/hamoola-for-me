import {
  type RequestActorContext,
  requestShipperApi,
} from '../../../shared/api/httpClient.ts';
import type {
  SavedLocationDto,
  UpdateSavedLocationPinsPayload,
  UpsertSavedLocationPayload,
} from '../types/savedLocations.types.ts';

export const savedLocationsApi = {
  list(
    params: { role?: string; search?: string; favoritesOnly?: boolean; archivedOnly?: boolean },
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<SavedLocationDto[]> {
    const qs = new URLSearchParams();
    if (params.archivedOnly) {
      qs.set('archivedOnly', 'true');
    } else {
      if (params.role && params.role !== 'All') qs.set('role', params.role);
      if (params.favoritesOnly) qs.set('favoritesOnly', 'true');
    }
    if (params.search?.trim()) qs.set('search', params.search.trim());
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return requestShipperApi<SavedLocationDto[]>(
      `/api/v1/transport-requests/saved-locations${suffix}`,
      { method: 'GET', signal },
      actor,
    );
  },

  create(
    payload: UpsertSavedLocationPayload,
    actor: RequestActorContext,
  ): Promise<SavedLocationDto> {
    return requestShipperApi<SavedLocationDto>(
      '/api/v1/transport-requests/saved-locations',
      { method: 'POST', body: JSON.stringify(payload) },
      actor,
    );
  },

  update(
    savedLocationId: string,
    payload: UpsertSavedLocationPayload,
    actor: RequestActorContext,
  ): Promise<SavedLocationDto> {
    return requestShipperApi<SavedLocationDto>(
      `/api/v1/transport-requests/saved-locations/${savedLocationId}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      actor,
    );
  },

  updatePins(
    savedLocationId: string,
    payload: UpdateSavedLocationPinsPayload,
    actor: RequestActorContext,
  ): Promise<SavedLocationDto> {
    return requestShipperApi<SavedLocationDto>(
      `/api/v1/transport-requests/saved-locations/${savedLocationId}/pins`,
      { method: 'POST', body: JSON.stringify(payload) },
      actor,
    );
  },

  recordUse(
    savedLocationId: string,
    actor: RequestActorContext,
  ): Promise<SavedLocationDto> {
    return requestShipperApi<SavedLocationDto>(
      `/api/v1/transport-requests/saved-locations/${savedLocationId}/record-use`,
      { method: 'POST', body: JSON.stringify({}) },
      actor,
    );
  },

  archive(
    savedLocationId: string,
    actor: RequestActorContext,
  ): Promise<boolean> {
    return requestShipperApi<boolean>(
      `/api/v1/transport-requests/saved-locations/${savedLocationId}`,
      { method: 'DELETE' },
      actor,
    );
  },

  restore(
    savedLocationId: string,
    actor: RequestActorContext,
  ): Promise<SavedLocationDto> {
    return requestShipperApi<SavedLocationDto>(
      `/api/v1/transport-requests/saved-locations/${savedLocationId}/restore`,
      { method: 'POST', body: JSON.stringify({}) },
      actor,
    );
  },
};
