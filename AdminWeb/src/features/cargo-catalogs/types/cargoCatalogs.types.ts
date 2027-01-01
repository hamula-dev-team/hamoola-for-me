import type { AppIconName } from '../../../shared/components/icons/iconNames.ts';

export type CargoTabKey = 'cargo' | 'itemTypes' | 'suggestions' | 'units' | 'packaging' | 'documents';

export type MeasurementUnitCategory = 'Weight' | 'Volume';

export interface CatalogVersionsMap {
  cargoCategories?: number;
  cargoItemTypes?: number;
  measurementUnits?: number;
  packagingUnits?: number;
  documentTypes?: number;
}

export interface CargoCategoryDto {
  cargoCategoryId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  visibleToIndividualShipper: boolean;
  visibleToCommercialShipper?: boolean;
  visibleToTransportPartner?: boolean;
  requiresCustomDescription: boolean;
  isRestrictedOrHazardous: boolean;
  isPhotoRequired: boolean;
  iconKey: string;
  sortOrder: number;
  isActive: boolean;
  rowVersion?: string;
  aliases?: string[] | null;
}

export interface CargoItemTypeDto {
  cargoItemTypeId: string;
  cargoCategoryId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  hsCodePrefix?: string | null;
  advisoryNotesAr?: string | null;
  advisoryNotesEn?: string | null;
  visibleToIndividualShipper: boolean;
  visibleToCommercialShipper: boolean;
  isRestrictedOrHazardous: boolean;
  requiresSpecialHandlingNotice: boolean;
  sortOrder: number;
  isActive: boolean;
  rowVersion?: string;
  aliases?: string[] | null;
}

export interface CargoItemTypeFormInput {
  cargoCategoryId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  hsCodePrefix: string;
  advisoryNotesAr: string;
  advisoryNotesEn: string;
  visibleToIndividualShipper: boolean;
  visibleToCommercialShipper: boolean;
  isRestrictedOrHazardous: boolean;
  requiresSpecialHandlingNotice: boolean;
  sortOrder: number;
}

export type CargoSuggestionStatus =
  | 'Pending'
  | 'NeedsClarification'
  | 'Approved'
  | 'MatchedExisting'
  | 'Rejected'
  | 'ReferredToSafety'
  | 'Withdrawn';

export interface CargoItemSuggestionDto {
  suggestionId: string;
  cargoCategoryId: string;
  proposedName: string;
  shortDescription?: string | null;
  submittedAccountType: string;
  occurrenceCount: number;
  status: CargoSuggestionStatus;
  matchedItemTypeId?: string | null;
  adminResolutionNote?: string | null;
  firstSeenAtUtc: string;
  lastSeenAtUtc: string;
  rowVersion?: string;
  lastRejectedAtUtc?: string | null;
  appealCount?: number;
  appealJustification?: string | null;
  safetyReviewId?: string | null;
  lastClarificationReply?: string | null;
  lastClarifiedAtUtc?: string | null;
  internalAdminNote?: string | null;
  clarificationRequestNote?: string | null;
}

export type CargoSuggestionReviewAction =
  | 'Approve'
  | 'MatchExisting'
  | 'NeedsClarification'
  | 'Reject'
  | 'ReferToSafety'
  | 'ReassignCategory';

export interface MeasurementUnitDto {
  unitId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  symbolAr: string;
  symbolEn: string;
  unitCategory: MeasurementUnitCategory;
  conversionFactorToBase: number;
  visibleToIndividualShipper: boolean;
  sortOrder: number;
  isActive: boolean;
  rowVersion?: string;
  aliases?: string[] | null;
}

export interface PackagingUnitDto {
  packagingUnitId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  requiresCustomDescription: boolean;
  visibleToIndividualShipper: boolean;
  iconKey: string;
  sortOrder: number;
  isActive: boolean;
  rowVersion?: string;
  aliases?: string[] | null;
}

export interface DocumentTypeDto {
  documentTypeId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  requiresCustomDescription: boolean;
  visibleToIndividualShipper: boolean;
  sortOrder: number;
  isActive: boolean;
  rowVersion?: string;
  activeRulesCount?: number;
  aliases?: string[] | null;
}

export interface DocumentTypeRuleImpactItemDto {
  ruleId: string;
  triggerKind: DocumentTriggerKind;
  triggerRefId?: string | null;
  requirementStage: DocumentRequirementStage;
}

export interface DocumentTypeRuleImpactDto {
  documentTypeId: string;
  activeRulesCount: number;
  rules: DocumentTypeRuleImpactItemDto[];
}

export type DocumentTriggerKind =
  | 'CargoCategory'
  | 'CargoHazardous'
  | 'PortPickup'
  | 'SpecialPermit'
  | 'TemperatureControl'
  | 'BodyType'
  | 'TrailerType';

export type DocumentRequirementStage =
  | 'Recommended'
  | 'RequiredBeforePublish'
  | 'RequiredBeforeDispatch';

export interface DocumentRequirementRuleDto {
  ruleId: string;
  documentTypeId: string;
  documentTypeCode: string;
  documentTypeNameAr: string;
  documentTypeNameEn: string;
  triggerKind: DocumentTriggerKind;
  triggerRefId?: string | null;
  triggerRefNameAr?: string | null;
  triggerRefNameEn?: string | null;
  requirementStage: DocumentRequirementStage;
  notesAr?: string | null;
  notesEn?: string | null;
  sortOrder: number;
  isActive: boolean;
  rowVersion?: string;
  isArchived?: boolean;
  archivedAtUtc?: string | null;
  archiveReason?: string | null;
  aliases?: string[] | null;
}

export interface DocumentRequirementRuleFormInput {
  documentTypeId: string;
  triggerKind: DocumentTriggerKind;
  triggerRefId: string;
  requirementStage: DocumentRequirementStage;
  notesAr: string;
  notesEn: string;
  sortOrder: number;
}

export interface CargoCategoryFormInput {
  code: string;
  nameAr: string;
  nameEn: string;
  iconKey: string;
  visibleToIndividualShipper: boolean;
  visibleToCommercialShipper: boolean;
  visibleToTransportPartner: boolean;
  isPhotoRequired: boolean;
  isRestrictedOrHazardous: boolean;
  sortOrder: number;
}

export interface MeasurementUnitFormInput {
  code: string;
  nameAr: string;
  nameEn: string;
  symbolAr: string;
  symbolEn: string;
  unitCategory: MeasurementUnitCategory;
  conversionFactorToBase: string;
  visibleToIndividualShipper: boolean;
  sortOrder: number;
}

export interface PackagingOrDocumentFormInput {
  code: string;
  nameAr: string;
  nameEn: string;
  iconKey: string;
  visibleToIndividualShipper: boolean;
  sortOrder: number;
}

export const CARGO_ICON_OPTIONS: Array<{ key: string; icon: AppIconName }> = [
  { key: 'cargo_food', icon: 'utensils' },
  { key: 'cargo_construction', icon: 'bricks' },
  { key: 'cargo_chemicals', icon: 'flask' },
  { key: 'cargo_furniture', icon: 'sofa' },
  { key: 'cargo_agriculture', icon: 'wheat' },
  { key: 'cargo_general', icon: 'packageBox' },
  { key: 'cargo_truck', icon: 'truck' },
  { key: 'cargo_other', icon: 'moreDots' },
];

export const PACKAGING_ICON_OPTIONS: Array<{ key: string; icon: AppIconName }> = [
  { key: 'pkg_carton', icon: 'packageBox' },
  { key: 'pkg_bag', icon: 'bag' },
  { key: 'pkg_pallet', icon: 'pallet' },
  { key: 'pkg_bundle', icon: 'layers' },
  { key: 'pkg_barrel', icon: 'barrel' },
  { key: 'pkg_crate', icon: 'crate' },
  { key: 'pkg_piece', icon: 'layers' },
  { key: 'pkg_other', icon: 'moreDots' },
];

const LEGACY_ICON_ALIASES: Record<string, AppIconName> = {
  food: 'utensils',
  construction: 'bricks',
  chemicals: 'flask',
  furniture: 'sofa',
  agriculture: 'wheat',
  general_cargo: 'packageBox',
  truck_load: 'truck',
  other: 'moreDots',
  carton: 'packageBox',
  bag: 'bag',
  pallet: 'pallet',
  barrel: 'barrel',
  crate: 'crate',
  piece: 'layers',
};

export function resolveCatalogAppIcon(
  iconKey: string | undefined,
  fallback: AppIconName = 'packageBox',
): AppIconName {
  const normalized = (iconKey ?? '').trim().toLowerCase();
  const match = [...CARGO_ICON_OPTIONS, ...PACKAGING_ICON_OPTIONS].find(
    (entry) => entry.key.toLowerCase() === normalized,
  );
  if (match) return match.icon;
  return LEGACY_ICON_ALIASES[normalized] ?? fallback;
}

export type AnyCatalogRow =
  | CargoCategoryDto
  | MeasurementUnitDto
  | PackagingUnitDto
  | DocumentTypeDto;

export function getCatalogRowId(tab: CargoTabKey, row: AnyCatalogRow): string {
  switch (tab) {
    case 'cargo':
      return (row as CargoCategoryDto).cargoCategoryId;
    case 'units':
      return (row as MeasurementUnitDto).unitId;
    case 'packaging':
      return (row as PackagingUnitDto).packagingUnitId;
    case 'documents':
      return (row as DocumentTypeDto).documentTypeId;
    case 'itemTypes':
    case 'suggestions':
      return '';
  }
}

export function isRowProtected(tab: CargoTabKey, row: AnyCatalogRow): boolean {
  if (tab === 'units') {
    const unit = row as MeasurementUnitDto;
    return unit.code === 'KG' || unit.code === 'CBM';
  }
  return Boolean(
    (row as CargoCategoryDto | PackagingUnitDto | DocumentTypeDto)
      .requiresCustomDescription,
  );
}
