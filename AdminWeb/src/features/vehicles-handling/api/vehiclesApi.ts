import { CatalogApiError } from '../../cargo-catalogs/api/cargoCatalogsApi.ts';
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

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

const API_BASE = '/api/v1/admin/catalogs/vehicles';

const TAB_ENDPOINT: Record<VehiclesTabKey, string> = {
  presets: 'presets',
  trucks: 'truck-types',
  bodies: 'body-types',
  trailers: 'trailer-types',
  handling: 'handling-requirements',
};

async function requestVehiclesJson<T>(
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

export const vehiclesApi = {
  getVersions(): Promise<VehicleVersionsMap> {
    return requestVehiclesJson<VehicleVersionsMap>('/versions');
  },

  listPresets(): Promise<VehiclePresetDto[]> {
    return requestVehiclesJson<VehiclePresetDto[]>('/presets');
  },
  listTruckTypes(): Promise<TruckTypeDto[]> {
    return requestVehiclesJson<TruckTypeDto[]>('/truck-types');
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
    bodyIdOrNull: number | null,
    trailerIdOrNull: number | null,
  ): Promise<VehiclePresetDto> {
    return requestVehiclesJson<VehiclePresetDto>('/presets', {
      method: 'POST',
      body: JSON.stringify({
        displayNameAr: input.displayNameAr.trim(),
        displayNameEn: input.displayNameEn.trim(),
        truckTypeId: Number(input.truckTypeId),
        bodyTypeId: bodyIdOrNull,
        trailerTypeId: trailerIdOrNull,
        visibleToIndividualShipper: input.visibleToIndividualShipper,
        iconKey: input.iconKey,
        imageUrl: input.imageUrl.trim() || null,
        sortOrder: input.sortOrder,
        isActive: input.isActive,
      }),
    });
  },
  updatePreset(
    id: number,
    input: VehiclePresetFormInput,
    bodyIdOrNull: number | null,
    trailerIdOrNull: number | null,
  ): Promise<VehiclePresetDto> {
    return requestVehiclesJson<VehiclePresetDto>(`/presets/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        displayNameAr: input.displayNameAr.trim(),
        displayNameEn: input.displayNameEn.trim(),
        truckTypeId: Number(input.truckTypeId),
        bodyTypeId: bodyIdOrNull,
        trailerTypeId: trailerIdOrNull,
        visibleToIndividualShipper: input.visibleToIndividualShipper,
        iconKey: input.iconKey,
        imageUrl: input.imageUrl.trim() || null,
        sortOrder: input.sortOrder,
        isActive: input.isActive,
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
            ? null
            : Number(input.defaultMinPayloadTons),
        defaultMaxPayloadTons:
          input.defaultMaxPayloadTons.trim() === ''
            ? null
            : Number(input.defaultMaxPayloadTons),
        axleCount:
          input.axleCount.trim() === '' ? null : Number(input.axleCount),
        iconKey: input.iconKey,
        imageUrl: input.imageUrl.trim() || null,
        sortOrder: input.sortOrder,
        isActive: input.isActive,
      }),
    });
  },
  updateTruckType(
    id: number,
    input: TruckTypeFormInput,
    isProtected: boolean,
  ): Promise<TruckTypeDto> {
    return requestVehiclesJson<TruckTypeDto>(`/truck-types/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        nameAr: input.nameAr.trim(),
        nameEn: input.nameEn.trim(),
        defaultMinPayloadTons: isProtected
          ? null
          : input.defaultMinPayloadTons.trim() === ''
            ? null
            : Number(input.defaultMinPayloadTons),
        defaultMaxPayloadTons: isProtected
          ? null
          : input.defaultMaxPayloadTons.trim() === ''
            ? null
            : Number(input.defaultMaxPayloadTons),
        axleCount: isProtected
          ? null
          : input.axleCount.trim() === ''
            ? null
            : Number(input.axleCount),
        iconKey: input.iconKey,
        imageUrl: input.imageUrl.trim() || null,
        sortOrder: input.sortOrder,
        isActive: isProtected ? true : input.isActive,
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
        isActive: input.isActive,
      }),
    });
  },
  updateBodyType(id: number, input: BodyTypeFormInput): Promise<BodyTypeDto> {
    return requestVehiclesJson<BodyTypeDto>(`/body-types/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        nameAr: input.nameAr.trim(),
        nameEn: input.nameEn.trim(),
        requiresTemperatureControl: input.requiresTemperatureControl,
        iconKey: input.iconKey,
        imageUrl: input.imageUrl.trim() || null,
        sortOrder: input.sortOrder,
        isActive: input.isActive,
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
        equivalentBodyTypeId: Number(input.equivalentBodyTypeId),
        standardLengthFeet:
          input.standardLengthFeet.trim() === ''
            ? null
            : Number(input.standardLengthFeet),
        maxPayloadTons: Number(input.maxPayloadTons),
        iconKey: input.iconKey,
        imageUrl: input.imageUrl.trim() || null,
        sortOrder: input.sortOrder,
        isActive: input.isActive,
      }),
    });
  },
  updateTrailerType(
    id: number,
    input: TrailerTypeFormInput,
  ): Promise<TrailerTypeDto> {
    return requestVehiclesJson<TrailerTypeDto>(`/trailer-types/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        nameAr: input.nameAr.trim(),
        nameEn: input.nameEn.trim(),
        equivalentBodyTypeId: Number(input.equivalentBodyTypeId),
        standardLengthFeet:
          input.standardLengthFeet.trim() === ''
            ? null
            : Number(input.standardLengthFeet),
        maxPayloadTons: Number(input.maxPayloadTons),
        iconKey: input.iconKey,
        imageUrl: input.imageUrl.trim() || null,
        sortOrder: input.sortOrder,
        isActive: input.isActive,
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
          iconKey: input.iconKey,
          imageUrl: input.imageUrl.trim() || null,
          sortOrder: input.sortOrder,
          isActive: input.isActive,
        }),
      },
    );
  },
  updateHandlingRequirement(
    id: number,
    input: HandlingRequirementFormInput,
    isProtected: boolean,
  ): Promise<HandlingRequirementDto> {
    return requestVehiclesJson<HandlingRequirementDto>(
      `/handling-requirements/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          nameAr: input.nameAr.trim(),
          nameEn: input.nameEn.trim(),
          appliesToAllVehicles: isProtected ? true : input.appliesToAllVehicles,
          visibleToIndividualShipper: input.visibleToIndividualShipper,
          compatibleBodyTypeIds:
            isProtected || input.appliesToAllVehicles
              ? []
              : input.compatibleBodyTypeIds,
          iconKey: input.iconKey,
          imageUrl: input.imageUrl.trim() || null,
          sortOrder: input.sortOrder,
          isActive: isProtected ? true : input.isActive,
        }),
      },
    );
  },

  toggleActive(tab: VehiclesTabKey, id: number): Promise<unknown> {
    return requestVehiclesJson(`/${TAB_ENDPOINT[tab]}/${id}/toggle-active`, {
      method: 'PATCH',
    });
  },

  reorder(tab: VehiclesTabKey, orderedIds: number[]): Promise<unknown> {
    return requestVehiclesJson(`/${TAB_ENDPOINT[tab]}/reorder`, {
      method: 'PATCH',
      body: JSON.stringify({ orderedIds }),
    });
  },
};
