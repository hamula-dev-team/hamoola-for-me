import {
  createApiClient,
} from '../../../shared/api/httpClient.ts';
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

const API_BASE = '/api/v1/admin/catalogs';
const requestJson = createApiClient(API_BASE);

const TAB_ENDPOINT: Record<CargoTabKey, string> = {
  cargo: 'cargo-categories',
  units: 'measurement-units',
  packaging: 'packaging-units',
  documents: 'document-types',
};

export const cargoCatalogsApi = {
  getVersions(signal?: AbortSignal): Promise<CatalogVersionsMap> {
    return requestJson<CatalogVersionsMap>('/versions', { signal });
  },

  listCargoCategories(signal?: AbortSignal): Promise<CargoCategoryDto[]> {
    return requestJson<CargoCategoryDto[]>(`/${TAB_ENDPOINT.cargo}`, { signal });
  },
  createCargoCategory(
    payload: CargoCategoryFormInput,
  ): Promise<CargoCategoryDto> {
    return requestJson<CargoCategoryDto>(`/${TAB_ENDPOINT.cargo}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateCargoCategory(
    id: string,
    payload: CargoCategoryFormInput,
    rowVersion?: string,
  ): Promise<CargoCategoryDto> {
    return requestJson<CargoCategoryDto>(`/${TAB_ENDPOINT.cargo}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...payload, rowVersion }),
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
    rowVersion?: string,
  ): Promise<MeasurementUnitDto> {
    return requestJson<MeasurementUnitDto>(`/${TAB_ENDPOINT.units}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...payload,
        conversionFactorToBase: Number(payload.conversionFactorToBase),
        rowVersion,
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
      body: JSON.stringify(payload),
    });
  },
  updatePackagingUnit(
    id: string,
    payload: PackagingOrDocumentFormInput,
    rowVersion?: string,
  ): Promise<PackagingUnitDto> {
    return requestJson<PackagingUnitDto>(`/${TAB_ENDPOINT.packaging}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...payload, rowVersion }),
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
    rowVersion?: string,
  ): Promise<DocumentTypeDto> {
    return requestJson<DocumentTypeDto>(`/${TAB_ENDPOINT.documents}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        code: payload.code,
        nameAr: payload.nameAr,
        nameEn: payload.nameEn,
        visibleToIndividualShipper: payload.visibleToIndividualShipper,
        sortOrder: payload.sortOrder,
        rowVersion,
      }),
    });
  },

  toggleActive(
    tab: CargoTabKey,
    id: string,
    isActive: boolean,
    rowVersion?: string,
  ): Promise<boolean> {
    return requestJson<boolean>(`/${TAB_ENDPOINT[tab]}/${id}/active`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive, rowVersion }),
    });
  },

  reorder(
    tab: CargoTabKey,
    orderedIds: string[],
  ): Promise<boolean> {
    return requestJson<boolean>(`/${TAB_ENDPOINT[tab]}/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ orderedIds }),
    });
  },
};
