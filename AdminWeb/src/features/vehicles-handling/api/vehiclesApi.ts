import { createApiClient } from '../../../shared/api/httpClient.ts';
import type {
  BodyTypeDto,
  BodyTypeFormInput,
  HandlingRequirementDto,
  HandlingRequirementFormInput,
  TrailerTypeDto,
  TrailerTypeFormInput,
  TruckTypeDto,
  TruckTypeFormInput,
  VehiclePresetDto,
  VehiclePresetFormInput,
  VehiclesTabKey,
  VehicleVersionsMap,
} from '../types/vehicles.types.ts';

const requestVehiclesJson = createApiClient('/api/v1/admin/catalogs/vehicles');

const TAB_ENDPOINT: Record<VehiclesTabKey, string> = {
  presets: 'presets',
  trucks: 'truck-types',
  bodies: 'body-types',
  trailers: 'trailer-types',
  handling: 'handling-requirements',
};

export const vehiclesApi = {
  getVersions(signal?: AbortSignal): Promise<VehicleVersionsMap> {
    return requestVehiclesJson<VehicleVersionsMap>('/versions', { signal });
  },

  listPresets(signal?: AbortSignal): Promise<VehiclePresetDto[]> {
    return requestVehiclesJson<VehiclePresetDto[]>('/presets', { signal });
  },
  listTruckTypes(signal?: AbortSignal): Promise<TruckTypeDto[]> {
    return requestVehiclesJson<TruckTypeDto[]>('/truck-types', { signal });
  },
  listBodyTypes(): Promise<BodyTypeDto[]> {
    return requestVehiclesJson<BodyTypeDto[]>('/body-types');
  },
  listTrailerTypes(): Promise<TrailerTypeDto[]> {
    return requestVehiclesJson<TrailerTypeDto[]>('/trailer-types');
  },
  listHandlingRequirements(): Promise<HandlingRequirementDto[]> {
    return requestVehiclesJson<HandlingRequirementDto[]>(
      '/handling-requirements',
    );
  },

  createPreset(
    input: VehiclePresetFormInput,
    bodyIdOrNull: string | null,
    trailerIdOrNull: string | null,
  ): Promise<VehiclePresetDto> {
    return requestVehiclesJson<VehiclePresetDto>('/presets', {
      method: 'POST',
      body: JSON.stringify({
        displayNameAr: input.displayNameAr.trim(),
        displayNameEn: input.displayNameEn.trim(),
        truckTypeId: input.truckTypeId,
        bodyTypeId: bodyIdOrNull,
        trailerTypeId: trailerIdOrNull,
        visibleToIndividualShipper: input.visibleToIndividualShipper,
        sortOrder: input.sortOrder,
      }),
    });
  },
  updatePreset(
    id: string,
    input: VehiclePresetFormInput,
    bodyIdOrNull: string | null,
    trailerIdOrNull: string | null,
    rowVersion?: string,
  ): Promise<VehiclePresetDto> {
    return requestVehiclesJson<VehiclePresetDto>(`/presets/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        displayNameAr: input.displayNameAr.trim(),
        displayNameEn: input.displayNameEn.trim(),
        truckTypeId: input.truckTypeId,
        bodyTypeId: bodyIdOrNull,
        trailerTypeId: trailerIdOrNull,
        visibleToIndividualShipper: input.visibleToIndividualShipper,
        sortOrder: input.sortOrder,
        rowVersion,
      }),
    });
  },

  createTruckType(input: TruckTypeFormInput): Promise<TruckTypeDto> {
    return requestVehiclesJson<TruckTypeDto>('/truck-types', {
      method: 'POST',
      body: JSON.stringify({
        code: input.code.trim().toUpperCase(),
        nameAr: input.nameAr.trim(),
        nameEn: input.nameEn.trim(),
        structuralCategory: input.structuralCategory,
        defaultMinPayloadTons:
          input.defaultMinPayloadTons.trim() === ''
            ? 0
            : Number(input.defaultMinPayloadTons),
        defaultMaxPayloadTons:
          input.defaultMaxPayloadTons.trim() === ''
            ? 0
            : Number(input.defaultMaxPayloadTons),
        axleCount:
          input.axleCount.trim() === '' ? null : Number(input.axleCount),
        iconKey: input.iconKey,
        imageUrl: input.imageUrl.trim() || null,
        sortOrder: input.sortOrder,
      }),
    });
  },
  updateTruckType(
    id: string,
    input: TruckTypeFormInput,
    isProtected: boolean,
    rowVersion?: string,
  ): Promise<TruckTypeDto> {
    return requestVehiclesJson<TruckTypeDto>(`/truck-types/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        code: input.code.trim().toUpperCase(),
        nameAr: input.nameAr.trim(),
        nameEn: input.nameEn.trim(),
        structuralCategory: input.structuralCategory,
        defaultMinPayloadTons: isProtected
          ? 0
          : Number(input.defaultMinPayloadTons),
        defaultMaxPayloadTons: isProtected
          ? 0
          : Number(input.defaultMaxPayloadTons),
        axleCount: isProtected
          ? null
          : input.axleCount.trim() === ''
            ? null
            : Number(input.axleCount),
        iconKey: input.iconKey,
        imageUrl: isProtected ? null : input.imageUrl.trim() || null,
        sortOrder: input.sortOrder,
        rowVersion,
      }),
    });
  },

  createBodyType(input: BodyTypeFormInput): Promise<BodyTypeDto> {
    return requestVehiclesJson<BodyTypeDto>('/body-types', {
      method: 'POST',
      body: JSON.stringify({
        code: input.code.trim().toUpperCase(),
        nameAr: input.nameAr.trim(),
        nameEn: input.nameEn.trim(),
        requiresTemperatureControl: input.requiresTemperatureControl,
        iconKey: input.iconKey,
        imageUrl: input.imageUrl.trim() || null,
        sortOrder: input.sortOrder,
      }),
    });
  },
  updateBodyType(
    id: string,
    input: BodyTypeFormInput,
    rowVersion?: string,
  ): Promise<BodyTypeDto> {
    return requestVehiclesJson<BodyTypeDto>(`/body-types/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        code: input.code.trim().toUpperCase(),
        nameAr: input.nameAr.trim(),
        nameEn: input.nameEn.trim(),
        requiresTemperatureControl: input.requiresTemperatureControl,
        iconKey: input.iconKey,
        imageUrl: input.imageUrl.trim() || null,
        sortOrder: input.sortOrder,
        rowVersion,
      }),
    });
  },

  createTrailerType(input: TrailerTypeFormInput): Promise<TrailerTypeDto> {
    return requestVehiclesJson<TrailerTypeDto>('/trailer-types', {
      method: 'POST',
      body: JSON.stringify({
        code: input.code.trim().toUpperCase(),
        nameAr: input.nameAr.trim(),
        nameEn: input.nameEn.trim(),
        equivalentBodyTypeId: input.equivalentBodyTypeId || null,
        requiresTemperatureControl: input.requiresTemperatureControl,
        standardLengthFeet:
          input.standardLengthFeet.trim() === ''
            ? null
            : Number(input.standardLengthFeet),
        maxPayloadTons: Number(input.maxPayloadTons),
        iconKey: input.iconKey,
        imageUrl: input.imageUrl.trim() || null,
        sortOrder: input.sortOrder,
      }),
    });
  },
  updateTrailerType(
    id: string,
    input: TrailerTypeFormInput,
    rowVersion?: string,
  ): Promise<TrailerTypeDto> {
    return requestVehiclesJson<TrailerTypeDto>(`/trailer-types/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        code: input.code.trim().toUpperCase(),
        nameAr: input.nameAr.trim(),
        nameEn: input.nameEn.trim(),
        equivalentBodyTypeId: input.equivalentBodyTypeId || null,
        requiresTemperatureControl: input.requiresTemperatureControl,
        standardLengthFeet:
          input.standardLengthFeet.trim() === ''
            ? null
            : Number(input.standardLengthFeet),
        maxPayloadTons: Number(input.maxPayloadTons),
        iconKey: input.iconKey,
        imageUrl: input.imageUrl.trim() || null,
        sortOrder: input.sortOrder,
        rowVersion,
      }),
    });
  },

  createHandlingRequirement(
    input: HandlingRequirementFormInput,
  ): Promise<HandlingRequirementDto> {
    return requestVehiclesJson<HandlingRequirementDto>(
      '/handling-requirements',
      {
        method: 'POST',
        body: JSON.stringify({
          code: input.code.trim().toUpperCase(),
          nameAr: input.nameAr.trim(),
          nameEn: input.nameEn.trim(),
          appliesToAllVehicles: input.appliesToAllVehicles,
          visibleToIndividualShipper: input.visibleToIndividualShipper,
          compatibleBodyTypeIds: input.appliesToAllVehicles
            ? []
            : input.compatibleBodyTypeIds,
          compatibleTrailerTypeIds: input.appliesToAllVehicles
            ? []
            : input.compatibleTrailerTypeIds,
          mandatoryBodyTypeIds: input.appliesToAllVehicles
            ? []
            : input.mandatoryBodyTypeIds,
          mandatoryTrailerTypeIds: input.appliesToAllVehicles
            ? []
            : input.mandatoryTrailerTypeIds,
          iconKey: input.iconKey,
          sortOrder: input.sortOrder,
        }),
      },
    );
  },
  updateHandlingRequirement(
    id: string,
    input: HandlingRequirementFormInput,
    isProtected: boolean,
    rowVersion?: string,
  ): Promise<HandlingRequirementDto> {
    return requestVehiclesJson<HandlingRequirementDto>(
      `/handling-requirements/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          code: input.code.trim().toUpperCase(),
          nameAr: input.nameAr.trim(),
          nameEn: input.nameEn.trim(),
          appliesToAllVehicles: isProtected ? true : input.appliesToAllVehicles,
          visibleToIndividualShipper: input.visibleToIndividualShipper,
          compatibleBodyTypeIds:
            isProtected || input.appliesToAllVehicles
              ? []
              : input.compatibleBodyTypeIds,
          compatibleTrailerTypeIds:
            isProtected || input.appliesToAllVehicles
              ? []
              : input.compatibleTrailerTypeIds,
          mandatoryBodyTypeIds:
            isProtected || input.appliesToAllVehicles
              ? []
              : input.mandatoryBodyTypeIds,
          mandatoryTrailerTypeIds:
            isProtected || input.appliesToAllVehicles
              ? []
              : input.mandatoryTrailerTypeIds,
          iconKey: input.iconKey,
          sortOrder: input.sortOrder,
          rowVersion,
        }),
      },
    );
  },

  toggleActive(
    tab: VehiclesTabKey,
    id: string,
    isActive: boolean,
    rowVersion?: string,
  ): Promise<boolean> {
    return requestVehiclesJson<boolean>(`/${TAB_ENDPOINT[tab]}/${id}/active`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive, rowVersion }),
    });
  },

  reorder(tab: VehiclesTabKey, orderedIds: string[]): Promise<boolean> {
    return requestVehiclesJson<boolean>(`/${TAB_ENDPOINT[tab]}/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ orderedIds }),
    });
  },
};
