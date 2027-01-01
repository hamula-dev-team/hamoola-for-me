import { describe, expect, it } from 'vitest';
import type { LocalDraftPayload } from '../../../shared/storage/shipperIndexedDb.ts';
import type {
  CargoCategoryItem,
  DocumentRequirementRuleItem,
  DocumentTypeItem,
  SyncLogisticsHubItem,
} from '../types/loads.types.ts';
import { evaluateDocumentSuggestions } from '../utils/documentRulesEvaluator.ts';
import { createEmptyDraftPayload } from '../utils/draftMappers.ts';

const baseDocs: DocumentTypeItem[] = [
  {
    documentTypeId: 'doc-sds',
    code: 'HAZMAT_SDS',
    nameAr: 'صحيفة السلامة',
    nameEn: 'SDS',
    requiresCustomDescription: false,
    visibleToIndividualShipper: false,
    sortOrder: 1,
    isActive: true,
  },
  {
    documentTypeId: 'doc-gate',
    code: 'GATE_PASS',
    nameAr: 'تصريح ميناء',
    nameEn: 'Gate Pass',
    requiresCustomDescription: false,
    visibleToIndividualShipper: false,
    sortOrder: 2,
    isActive: true,
  },
];

const rules: DocumentRequirementRuleItem[] = [
  {
    ruleId: 'r-haz',
    documentTypeId: 'doc-sds',
    documentTypeCode: 'HAZMAT_SDS',
    documentTypeNameAr: 'صحيفة السلامة',
    documentTypeNameEn: 'SDS',
    triggerKind: 'CargoHazardous',
    requirementStage: 'RequiredBeforeDispatch',
    sortOrder: 1,
    isActive: true,
  },
  {
    ruleId: 'r-port',
    documentTypeId: 'doc-gate',
    documentTypeCode: 'GATE_PASS',
    documentTypeNameAr: 'تصريح ميناء',
    documentTypeNameEn: 'Gate Pass',
    triggerKind: 'PortPickup',
    requirementStage: 'RequiredBeforeDispatch',
    sortOrder: 2,
    isActive: true,
  },
];

const basePayload = (overrides?: Partial<LocalDraftPayload>): LocalDraftPayload => ({
  ...createEmptyDraftPayload('YER', null),
  primaryCargoCategoryId: 'cat-food',
  enteredWeightValue: 10,
  estimatedTotalWeightKg: 10000,
  ...overrides,
});

const categories: CargoCategoryItem[] = [
  {
    cargoCategoryId: 'cat-food',
    code: 'FOOD',
    nameAr: 'غذائي',
    nameEn: 'Food',
    requiresCustomDescription: false,
    visibleToIndividualShipper: true,
    isRestrictedOrHazardous: false,
    isPhotoRequired: false,
    sortOrder: 1,
    isActive: true,
  },
  {
    cargoCategoryId: 'cat-chem',
    code: 'CHEMICALS',
    nameAr: 'كيميائي',
    nameEn: 'Chemicals',
    requiresCustomDescription: false,
    visibleToIndividualShipper: false,
    isRestrictedOrHazardous: true,
    isPhotoRequired: true,
    sortOrder: 2,
    isActive: true,
  },
];

const hubs: SyncLogisticsHubItem[] = [
  {
    hubId: 'hub-port',
    regionId: 'r1',
    cityId: 'c1',
    hubKind: 'Port',
    nameAr: 'ميناء عدن',
    nameEn: 'Aden Port',
    centerLatitude: 12.8,
    centerLongitude: 45.0,
    normalizedSearchText: 'ميناء عدن',
    geofenceRadiusKm: 4,
    sortOrder: 1,
  },
];

describe('evaluateDocumentSuggestions', () => {
  it('returns zero required docs for normal domestic dry food load', () => {
    const res = evaluateDocumentSuggestions({
      rules,
      documentTypes: baseDocs,
      payload: basePayload(),
      cargoCategories: categories,
      cargoItemTypes: [],
      logisticsHubs: hubs,
      selectedBody: null,
      selectedTrailer: null,
      attachedDocumentTypeIds: new Set(),
    });
    expect(res).toHaveLength(0);
  });

  it('flags HAZMAT_SDS before dispatch for hazardous category and marks attached accurately', () => {
    const res = evaluateDocumentSuggestions({
      rules,
      documentTypes: baseDocs,
      payload: basePayload({ primaryCargoCategoryId: 'cat-chem' }),
      cargoCategories: categories,
      cargoItemTypes: [],
      logisticsHubs: hubs,
      selectedBody: null,
      selectedTrailer: null,
      attachedDocumentTypeIds: new Set(['doc-sds']),
    });
    expect(res).toHaveLength(1);
    expect(res[0]?.documentTypeCode).toBe('HAZMAT_SDS');
    expect(res[0]?.isAttached).toBe(true);
  });

  it('flags GATE_PASS before dispatch only for Port Pickup stops', () => {
    const res = evaluateDocumentSuggestions({
      rules,
      documentTypes: baseDocs,
      payload: basePayload({
        locations: [
          {
            locationType: 'Pickup',
            sequenceOrder: 1,
            regionId: 'r1',
            cityId: 'c1',
            logisticsHubId: 'hub-port',
            logisticsHubAccessPointId: null,
            districtId: null,
            customCityName: null,
            customDistrictName: null,
            latitude: null,
            longitude: null,
            coordinatePrecision: null,
            facilityName: null,
            addressLine: null,
            locationLandmarkNotes: null,
            contactName: null,
            contactPhone: null,
            windowStartUtc: null,
            windowEndUtc: null,
          },
        ],
      }),
      cargoCategories: categories,
      cargoItemTypes: [],
      logisticsHubs: hubs,
      selectedBody: null,
      selectedTrailer: null,
      attachedDocumentTypeIds: new Set(),
    });
    expect(res.map((r) => r.documentTypeCode)).toEqual(['GATE_PASS']);
  });

  it('hides commercial-only dispatch/recommended rules from Individual shippers', () => {
    const res = evaluateDocumentSuggestions({
      rules,
      documentTypes: baseDocs,
      payload: basePayload({ primaryCargoCategoryId: 'cat-chem' }),
      cargoCategories: categories,
      cargoItemTypes: [],
      logisticsHubs: hubs,
      selectedBody: null,
      selectedTrailer: null,
      attachedDocumentTypeIds: new Set(),
      isCommercial: false,
    });
    expect(res).toHaveLength(0);
  });

  it('flags commercial-only RequiredBeforePublish rules as blocked for Individual shippers', () => {
    const publishRules: DocumentRequirementRuleItem[] = [
      {
        ruleId: 'r-pub',
        documentTypeId: 'doc-sds',
        documentTypeCode: 'HAZMAT_SDS',
        documentTypeNameAr: 'صحيفة السلامة',
        documentTypeNameEn: 'SDS',
        triggerKind: 'CargoHazardous',
        requirementStage: 'RequiredBeforePublish',
        sortOrder: 1,
        isActive: true,
      },
    ];
    const res = evaluateDocumentSuggestions({
      rules: publishRules,
      documentTypes: baseDocs,
      payload: basePayload({ primaryCargoCategoryId: 'cat-chem' }),
      cargoCategories: categories,
      cargoItemTypes: [],
      logisticsHubs: hubs,
      selectedBody: null,
      selectedTrailer: null,
      attachedDocumentTypeIds: new Set(),
      isCommercial: false,
    });
    expect(res).toHaveLength(1);
    expect(res[0]?.isCommercialOnlyBlocked).toBe(true);
  });
});
