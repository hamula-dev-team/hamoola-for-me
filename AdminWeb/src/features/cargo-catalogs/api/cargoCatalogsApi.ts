import {
  createApiClient,
} from '../../../shared/api/httpClient.ts';
import type {
  CargoCategoryDto,
  CargoCategoryFormInput,
  CargoItemSuggestionDto,
  CargoItemTypeDto,
  CargoItemTypeFormInput,
  CargoSuggestionReviewAction,
  CargoTabKey,
  CatalogVersionsMap,
  DocumentRequirementRuleDto,
  DocumentRequirementRuleFormInput,
  DocumentTypeDto,
  DocumentTypeRuleImpactDto,
  MeasurementUnitDto,
  MeasurementUnitFormInput,
  PackagingOrDocumentFormInput,
  PackagingUnitDto,
} from '../types/cargoCatalogs.types.ts';

const API_BASE = '/api/v1/admin/catalogs';
const requestJson = createApiClient(API_BASE);

const TAB_ENDPOINT: Record<Exclude<CargoTabKey, 'suggestions'>, string> = {
  cargo: 'cargo-categories',
  itemTypes: 'cargo-item-types',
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

  listCargoItemTypes(
    cargoCategoryId?: string,
    signal?: AbortSignal,
  ): Promise<CargoItemTypeDto[]> {
    const qs = cargoCategoryId
      ? `?cargoCategoryId=${encodeURIComponent(cargoCategoryId)}`
      : '';
    return requestJson<CargoItemTypeDto[]>(`/${TAB_ENDPOINT.itemTypes}${qs}`, {
      signal,
    });
  },
  createCargoItemType(
    payload: CargoItemTypeFormInput,
  ): Promise<CargoItemTypeDto> {
    return requestJson<CargoItemTypeDto>(`/${TAB_ENDPOINT.itemTypes}`, {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        hsCodePrefix: payload.hsCodePrefix.trim() || null,
        advisoryNotesAr: payload.advisoryNotesAr.trim() || null,
        advisoryNotesEn: payload.advisoryNotesEn.trim() || null,
      }),
    });
  },
  updateCargoItemType(
    id: string,
    payload: CargoItemTypeFormInput,
    rowVersion?: string,
  ): Promise<CargoItemTypeDto> {
    return requestJson<CargoItemTypeDto>(`/${TAB_ENDPOINT.itemTypes}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...payload,
        hsCodePrefix: payload.hsCodePrefix.trim() || null,
        advisoryNotesAr: payload.advisoryNotesAr.trim() || null,
        advisoryNotesEn: payload.advisoryNotesEn.trim() || null,
        rowVersion,
      }),
    });
  },

  listCargoItemSuggestions(
    status?: string,
    cargoCategoryId?: string,
    signal?: AbortSignal,
  ): Promise<CargoItemSuggestionDto[]> {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (cargoCategoryId) params.set('cargoCategoryId', cargoCategoryId);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return requestJson<CargoItemSuggestionDto[]>(
      `/cargo-item-suggestions${qs}`,
      { signal },
    );
  },
  reviewCargoItemSuggestion(
    id: string,
    payload: {
      action: CargoSuggestionReviewAction;
      adminNote?: string | null;
      internalNote?: string | null;
      matchedItemTypeId?: string | null;
      newItemType?: Record<string, unknown> | null;
      rowVersion?: string;
      newCargoCategoryId?: string | null;
    },
  ): Promise<CargoItemSuggestionDto> {
    return requestJson<CargoItemSuggestionDto>(
      `/cargo-item-suggestions/${id}/review`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  toggleActive(
    tab: Exclude<CargoTabKey, 'suggestions'>,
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
    tab: Exclude<CargoTabKey, 'suggestions'>,
    orderedIds: string[],
  ): Promise<boolean> {
    return requestJson<boolean>(`/${TAB_ENDPOINT[tab]}/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ orderedIds }),
    });
  },

  listDocumentRules(signal?: AbortSignal): Promise<DocumentRequirementRuleDto[]> {
    return requestJson<DocumentRequirementRuleDto[]>('/document-requirement-rules', { signal });
  },
  createDocumentRule(
    payload: DocumentRequirementRuleFormInput,
  ): Promise<DocumentRequirementRuleDto> {
    return requestJson<DocumentRequirementRuleDto>('/document-requirement-rules', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        triggerRefId: payload.triggerRefId || null,
        notesAr: payload.notesAr.trim() || null,
        notesEn: payload.notesEn.trim() || null,
      }),
    });
  },
  updateDocumentRule(
    id: string,
    payload: DocumentRequirementRuleFormInput,
    rowVersion?: string,
  ): Promise<DocumentRequirementRuleDto> {
    return requestJson<DocumentRequirementRuleDto>(`/document-requirement-rules/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...payload,
        triggerRefId: payload.triggerRefId || null,
        notesAr: payload.notesAr.trim() || null,
        notesEn: payload.notesEn.trim() || null,
        rowVersion,
      }),
    });
  },
  toggleDocumentRuleActive(
    id: string,
    isActive: boolean,
    rowVersion?: string,
  ): Promise<boolean> {
    return requestJson<boolean>(`/document-requirement-rules/${id}/active`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive, rowVersion }),
    });
  },
  getDocumentTypeRuleImpact(id: string, signal?: AbortSignal): Promise<DocumentTypeRuleImpactDto> {
    return requestJson<DocumentTypeRuleImpactDto>(`/${TAB_ENDPOINT.documents}/${id}/rule-impact`, { signal });
  },
  archiveDocumentRule(id: string, reason?: string | null, rowVersion?: string): Promise<boolean> {
    return requestJson<boolean>(`/document-requirement-rules/${id}/archive`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason?.trim() || null, rowVersion }),
    });
  },
  deleteDocumentRule(id: string): Promise<boolean> {
    return requestJson<boolean>(`/document-requirement-rules/${id}/archive`, {
      method: 'POST',
      body: JSON.stringify({ reason: null }),
    });
  },
};
