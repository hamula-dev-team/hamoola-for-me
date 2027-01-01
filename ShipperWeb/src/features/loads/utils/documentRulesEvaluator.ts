import type { LocalDraftPayload } from '../../../shared/storage/shipperIndexedDb.ts';
import type {
  BodyTypeItem,
  CargoCategoryItem,
  CargoItemTypeItem,
  DocumentRequirementRuleItem,
  DocumentRequirementStage,
  DocumentTypeItem,
  SyncLogisticsHubItem,
  TrailerTypeItem,
} from '../types/loads.types.ts';

export interface EvaluatedDocumentSuggestion {
  ruleId: string;
  documentTypeId: string;
  documentTypeCode: string;
  nameAr: string;
  nameEn: string;
  requirementStage: DocumentRequirementStage;
  triggerKind: DocumentRequirementRuleItem['triggerKind'];
  notesAr?: string | null;
  notesEn?: string | null;
  isAttached: boolean;
  isCommercialOnlyBlocked?: boolean;
}

const STAGE_ORDER: Record<DocumentRequirementStage, number> = {
  RequiredBeforePublish: 0,
  RequiredBeforeDispatch: 1,
  Recommended: 2,
};

export function evaluateDocumentSuggestions(params: {
  rules: DocumentRequirementRuleItem[];
  documentTypes: DocumentTypeItem[];
  payload: LocalDraftPayload;
  cargoCategories: CargoCategoryItem[];
  cargoItemTypes: CargoItemTypeItem[];
  logisticsHubs: SyncLogisticsHubItem[];
  selectedBody: BodyTypeItem | null;
  selectedTrailer: TrailerTypeItem | null;
  attachedDocumentTypeIds: Set<string>;
  isCommercial?: boolean;
}): EvaluatedDocumentSuggestion[] {
  const {
    rules,
    documentTypes,
    payload,
    cargoCategories,
    cargoItemTypes,
    logisticsHubs,
    selectedBody,
    selectedTrailer,
    attachedDocumentTypeIds,
    isCommercial = true,
  } = params;

  if (!rules.length) return [];

  const activeCategory = cargoCategories.find(
    (c) => c.cargoCategoryId === payload.primaryCargoCategoryId,
  );
  const selectedItemTypes = new Set(
    (payload.items ?? [])
      .map((i) => i.cargoItemTypeId)
      .filter((id): id is string => Boolean(id)),
  );
  const isHazardous =
    Boolean(activeCategory?.isRestrictedOrHazardous) ||
    cargoItemTypes.some(
      (it) => selectedItemTypes.has(it.cargoItemTypeId) && it.isRestrictedOrHazardous,
    );

  const isPortPickup = payload.locations.some((stop) => {
    if (stop.locationType !== 'Pickup' || !stop.logisticsHubId) return false;
    const hub = logisticsHubs.find((h) => h.hubId === stop.logisticsHubId);
    return hub?.hubKind?.toLowerCase() === 'port';
  });

  const requiresTemp = Boolean(
    selectedBody?.requiresTemperatureControl || selectedTrailer?.requiresTemperatureControl,
  );

  const docTypeMap = new Map(documentTypes.map((d) => [d.documentTypeId, d]));
  const byDocId = new Map<string, EvaluatedDocumentSuggestion>();

  for (const rule of rules) {
    if (!rule.isActive) continue;
    const triggered =
      (rule.triggerKind === 'CargoCategory' &&
        Boolean(payload.primaryCargoCategoryId) &&
        rule.triggerRefId === payload.primaryCargoCategoryId) ||
      (rule.triggerKind === 'CargoHazardous' && isHazardous) ||
      (rule.triggerKind === 'PortPickup' && isPortPickup) ||
      (rule.triggerKind === 'SpecialPermit' && Boolean(payload.requiresSpecialPermit)) ||
      (rule.triggerKind === 'TemperatureControl' && requiresTemp) ||
      (rule.triggerKind === 'BodyType' &&
        Boolean(payload.bodyTypeId) &&
        rule.triggerRefId === payload.bodyTypeId) ||
      (rule.triggerKind === 'TrailerType' &&
        Boolean(payload.trailerTypeId) &&
        rule.triggerRefId === payload.trailerTypeId);

    if (!triggered) continue;

    const dt = docTypeMap.get(rule.documentTypeId);
    const isCommercialOnlyBlocked =
      !isCommercial && (!dt || dt.visibleToIndividualShipper === false);
    if (isCommercialOnlyBlocked && rule.requirementStage !== 'RequiredBeforePublish') {
      continue;
    }

    const candidate: EvaluatedDocumentSuggestion = {
      ruleId: rule.ruleId,
      documentTypeId: rule.documentTypeId,
      documentTypeCode: rule.documentTypeCode || dt?.code || '',
      nameAr: rule.documentTypeNameAr || dt?.nameAr || rule.documentTypeCode,
      nameEn: rule.documentTypeNameEn || dt?.nameEn || rule.documentTypeCode,
      requirementStage: rule.requirementStage,
      triggerKind: rule.triggerKind,
      notesAr: rule.notesAr,
      notesEn: rule.notesEn,
      isAttached: attachedDocumentTypeIds.has(rule.documentTypeId),
      isCommercialOnlyBlocked,
    };

    const existing = byDocId.get(rule.documentTypeId);
    if (!existing || STAGE_ORDER[candidate.requirementStage] < STAGE_ORDER[existing.requirementStage]) {
      byDocId.set(rule.documentTypeId, candidate);
    }
  }

  return Array.from(byDocId.values()).sort(
    (a, b) => STAGE_ORDER[a.requirementStage] - STAGE_ORDER[b.requirementStage],
  );
}
