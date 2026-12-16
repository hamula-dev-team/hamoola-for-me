import type {
  CargoCategoryDto,
  CargoCategoryFormInput,
  CargoTabKey,
  CatalogVersionsMap,
  DocumentTypeDto,
  MeasurementUnitDto,
  MeasurementUnitFormInput,
  PackagingOrDocumentFormInput,
  PackagingUnitDto,
} from '../types/cargoCatalogs.types.ts';

export type CatalogApiErrorKind =
  | 'apiUnavailable'
  | 'conflict'
  | 'forbidden'
  | 'unauthorized'
  | 'validation'
  | 'serverError'
  | 'network';

export class CatalogApiError extends Error {
  readonly kind: CatalogApiErrorKind;

  constructor(kind: CatalogApiErrorKind, message?: string) {
    super(message ?? kind);
    this.kind = kind;
  }
}

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

const API_BASE = '/api/v1/admin/catalogs';

const TAB_ENDPOINT: Record<CargoTabKey, string> = {
  cargo: 'cargo-categories',
  units: 'measurement-units',
  packaging: 'packaging-units',
  documents: 'document-types',
};

async function requestJson<T>(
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

export const cargoCatalogsApi = {
  getVersions(): Promise<CatalogVersionsMap> {
    return requestJson<CatalogVersionsMap>('/versions');
  },

  listCargoCategories(): Promise<CargoCategoryDto[]> {
    return requestJson<CargoCategoryDto[]>(`/${TAB_ENDPOINT.cargo}`);
  },
  createCargoCategory(
    payload: CargoCategoryFormInput,
  ): Promise<CargoCategoryDto> {
    return requestJson<CargoCategoryDto>(`/${TAB_ENDPOINT.cargo}`, {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        mediaUrl: payload.mediaUrl.trim() || null,
      }),
    });
  },
  updateCargoCategory(
    id: string,
    payload: CargoCategoryFormInput,
    xmin?: string,
  ): Promise<CargoCategoryDto> {
    return requestJson<CargoCategoryDto>(`/${TAB_ENDPOINT.cargo}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...payload,
        mediaUrl: payload.mediaUrl.trim() || null,
        xmin,
      }),
    });
  },

  listMeasurementUnits(): Promise<MeasurementUnitDto[]> {
    return requestJson<MeasurementUnitDto[]>(`/${TAB_ENDPOINT.units}`);
  },
  createMeasurementUnit(
    payload: MeasurementUnitFormInput,
  ): Promise<MeasurementUnitDto> {
    return requestJson<MeasurementUnitDto>(`/${TAB_ENDPOINT.units}`, {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        conversionFactorToBase: Number(payload.conversionFactorToBase),
      }),
    });
  },
  updateMeasurementUnit(
    id: string,
    payload: MeasurementUnitFormInput,
    xmin?: string,
  ): Promise<MeasurementUnitDto> {
    return requestJson<MeasurementUnitDto>(`/${TAB_ENDPOINT.units}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...payload,
        conversionFactorToBase: Number(payload.conversionFactorToBase),
        xmin,
      }),
    });
  },

  listPackagingUnits(): Promise<PackagingUnitDto[]> {
    return requestJson<PackagingUnitDto[]>(`/${TAB_ENDPOINT.packaging}`);
  },
  createPackagingUnit(
    payload: PackagingOrDocumentFormInput,
  ): Promise<PackagingUnitDto> {
    return requestJson<PackagingUnitDto>(`/${TAB_ENDPOINT.packaging}`, {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        mediaUrl: payload.mediaUrl.trim() || null,
      }),
    });
  },
  updatePackagingUnit(
    id: string,
    payload: PackagingOrDocumentFormInput,
    xmin?: string,
  ): Promise<PackagingUnitDto> {
    return requestJson<PackagingUnitDto>(`/${TAB_ENDPOINT.packaging}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...payload,
        mediaUrl: payload.mediaUrl.trim() || null,
        xmin,
      }),
    });
  },

  listDocumentTypes(): Promise<DocumentTypeDto[]> {
    return requestJson<DocumentTypeDto[]>(`/${TAB_ENDPOINT.documents}`);
  },
  createDocumentType(
    payload: PackagingOrDocumentFormInput,
  ): Promise<DocumentTypeDto> {
    return requestJson<DocumentTypeDto>(`/${TAB_ENDPOINT.documents}`, {
      method: 'POST',
      body: JSON.stringify({
        code: payload.code,
        nameAr: payload.nameAr,
        nameEn: payload.nameEn,
        visibleToIndividualShipper: payload.visibleToIndividualShipper,
        sortOrder: payload.sortOrder,
      }),
    });
  },
  updateDocumentType(
    id: string,
    payload: PackagingOrDocumentFormInput,
    xmin?: string,
  ): Promise<DocumentTypeDto> {
    return requestJson<DocumentTypeDto>(`/${TAB_ENDPOINT.documents}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        code: payload.code,
        nameAr: payload.nameAr,
        nameEn: payload.nameEn,
        visibleToIndividualShipper: payload.visibleToIndividualShipper,
        sortOrder: payload.sortOrder,
        xmin,
      }),
    });
  },

  toggleActive(
    tab: CargoTabKey,
    id: string,
    isActive: boolean,
    xmin?: string,
  ): Promise<void> {
    return requestJson<void>(`/${TAB_ENDPOINT[tab]}/${id}/active`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive, xmin }),
    });
  },

  reorder(
    tab: CargoTabKey,
    orderedIds: string[],
  ): Promise<void> {
    return requestJson<void>(`/${TAB_ENDPOINT[tab]}/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ orderedIds }),
    });
  },
};
