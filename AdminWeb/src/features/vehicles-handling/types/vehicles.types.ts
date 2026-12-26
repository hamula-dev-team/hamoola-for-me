import type { AppIconName } from '../../../shared/components/icons/iconNames.ts';

export type VehiclesTabKey =
  | 'presets'
  | 'trucks'
  | 'bodies'
  | 'trailers'
  | 'handling';

export type TruckStructuralCategory = 'Rigid' | 'Articulated' | 'Custom';

export interface VehicleVersionsMap {
  presets?: number;
  trucks?: number;
  bodies?: number;
  trailers?: number;
  handling?: number;
}

export interface VehicleIconOption {
  key: string;
  iconName: AppIconName;
  labelKey: string;
}

export const TRUCK_ICON_OPTIONS: readonly VehicleIconOption[] = [
  { key: 'truck_dyna', iconName: 'truckDyna', labelKey: 'icons.truckDyna' },
  { key: 'truck_lorry', iconName: 'truckLorry', labelKey: 'icons.truckLorry' },
  { key: 'truck_six_wheeler', iconName: 'truckSixWheeler', labelKey: 'icons.truckSixWheeler' },
  { key: 'truck_tractor_head', iconName: 'truckTractorHead', labelKey: 'icons.truckTractorHead' },
  { key: 'truck_other', iconName: 'sliders', labelKey: 'icons.other' },
] as const;

export const BODY_ICON_OPTIONS: readonly VehicleIconOption[] = [
  { key: 'body_flatbed', iconName: 'bodyFlatbed', labelKey: 'icons.bodyFlatbed' },
  { key: 'body_dry_box', iconName: 'bodyDryBox', labelKey: 'icons.bodyDryBox' },
  { key: 'body_reefer', iconName: 'bodyReefer', labelKey: 'icons.bodyReefer' },
  { key: 'body_dropside', iconName: 'bodyDropside', labelKey: 'icons.bodyDropside' },
  { key: 'body_tipper', iconName: 'bodyTipper', labelKey: 'icons.bodyTipper' },
  { key: 'body_tanker', iconName: 'bodyTanker', labelKey: 'icons.bodyTanker' },
] as const;

export const TRAILER_ICON_OPTIONS: readonly VehicleIconOption[] = [
  { key: 'trailer_flatbed', iconName: 'bodyFlatbed', labelKey: 'icons.trailerFlatbed' },
  { key: 'trailer_lowbed', iconName: 'trailerLowbed', labelKey: 'icons.trailerLowbed' },
  { key: 'trailer_container', iconName: 'trailerContainer', labelKey: 'icons.trailerContainer' },
  { key: 'trailer_reefer', iconName: 'bodyReefer', labelKey: 'icons.trailerReefer' },
] as const;

export const HANDLING_ICON_OPTIONS: readonly VehicleIconOption[] = [
  { key: 'req_tarp', iconName: 'handlingTarp', labelKey: 'icons.reqTarp' },
  { key: 'req_chains', iconName: 'handlingChains', labelKey: 'icons.reqChains' },
  { key: 'req_liftgate', iconName: 'handlingLiftgate', labelKey: 'icons.reqLiftgate' },
  { key: 'req_precool', iconName: 'bodyReefer', labelKey: 'icons.reqPrecool' },
  { key: 'req_hse', iconName: 'shieldCheck', labelKey: 'icons.reqHse' },
  { key: 'req_crane', iconName: 'handlingCrane', labelKey: 'icons.reqCrane' },
  { key: 'req_escort', iconName: 'truck', labelKey: 'icons.reqEscort' },
  { key: 'req_other', iconName: 'sliders', labelKey: 'icons.other' },
] as const;

const ICON_KEY_TO_APP_ICON: Record<string, AppIconName> = {
  truck_dyna: 'truckDyna',
  truck_lorry: 'truckLorry',
  truck_six_wheeler: 'truckSixWheeler',
  truck_tractor_head: 'truckTractorHead',
  truck_other: 'sliders',
  body_flatbed: 'bodyFlatbed',
  body_dry_box: 'bodyDryBox',
  body_reefer: 'bodyReefer',
  body_dropside: 'bodyDropside',
  body_tipper: 'bodyTipper',
  body_tanker: 'bodyTanker',
  trailer_flatbed: 'bodyFlatbed',
  trailer_lowbed: 'trailerLowbed',
  trailer_container: 'trailerContainer',
  trailer_reefer: 'bodyReefer',
  req_tarp: 'handlingTarp',
  req_chains: 'handlingChains',
  req_liftgate: 'handlingLiftgate',
  req_precool: 'bodyReefer',
  req_hse: 'shieldCheck',
  req_crane: 'handlingCrane',
  req_escort: 'truck',
  req_other: 'sliders',
  truck: 'truck',
  layers: 'layers',
  shieldCheck: 'shieldCheck',
  sliders: 'sliders',
  scale: 'scale',
  lock: 'lock',
};

export function resolveVehicleAppIcon(
  iconKey?: string | null,
  fallback: AppIconName = 'truck',
): AppIconName {
  if (!iconKey) return fallback;
  return ICON_KEY_TO_APP_ICON[iconKey] ?? fallback;
}

export interface VehiclePresetDto {
  presetId: string;
  displayNameAr: string;
  displayNameEn: string;
  truckTypeId: string;
  bodyTypeId: string | null;
  trailerTypeId: string | null;
  visibleToIndividualShipper: boolean;
  /** Derived server-side from trailer -> body -> truck. */
  iconKey: string | null;
  /** Derived server-side from trailer -> body -> truck. */
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  rowVersion?: string;
}

export interface TruckTypeDto {
  truckTypeId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  structuralCategory: TruckStructuralCategory;
  requiresCustomDescription: boolean;
  defaultMinPayloadTons: number;
  defaultMaxPayloadTons: number;
  axleCount: number | null;
  iconKey: string;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  rowVersion?: string;
}

export interface BodyTypeDto {
  bodyTypeId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  requiresTemperatureControl: boolean;
  iconKey: string;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  rowVersion?: string;
}

export interface TrailerTypeDto {
  trailerTypeId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  equivalentBodyTypeId: string | null;
  requiresTemperatureControl?: boolean;
  standardLengthFeet: number | null;
  maxPayloadTons: number;
  iconKey: string;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  rowVersion?: string;
}

export interface HandlingRequirementDto {
  requirementId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  appliesToAllVehicles: boolean;
  requiresCustomDescription: boolean;
  visibleToIndividualShipper: boolean;
  compatibleBodyTypeIds: string[];
  compatibleTrailerTypeIds?: string[];
  mandatoryBodyTypeIds?: string[];
  mandatoryTrailerTypeIds?: string[];
  iconKey: string;
  sortOrder: number;
  isActive: boolean;
  rowVersion?: string;
}

export type AnyVehicleRow =
  | VehiclePresetDto
  | TruckTypeDto
  | BodyTypeDto
  | TrailerTypeDto
  | HandlingRequirementDto;

export type VehicleDrawerMode =
  | { kind: 'preset'; item?: VehiclePresetDto }
  | { kind: 'truck'; item?: TruckTypeDto }
  | { kind: 'body'; item?: BodyTypeDto }
  | { kind: 'trailer'; item?: TrailerTypeDto }
  | { kind: 'handling'; item?: HandlingRequirementDto };

export interface VehiclePresetFormInput {
  displayNameAr: string;
  displayNameEn: string;
  truckTypeId: string;
  bodyTypeId: string;
  trailerTypeId: string;
  visibleToIndividualShipper: boolean;
  sortOrder: number;
}

export interface TruckTypeFormInput {
  code: string;
  nameAr: string;
  nameEn: string;
  structuralCategory: TruckStructuralCategory;
  defaultMinPayloadTons: string;
  defaultMaxPayloadTons: string;
  axleCount: string;
  iconKey: string;
  imageUrl: string;
  sortOrder: number;
}

export interface BodyTypeFormInput {
  code: string;
  nameAr: string;
  nameEn: string;
  requiresTemperatureControl: boolean;
  iconKey: string;
  imageUrl: string;
  sortOrder: number;
}

export interface TrailerTypeFormInput {
  code: string;
  nameAr: string;
  nameEn: string;
  equivalentBodyTypeId: string;
  requiresTemperatureControl: boolean;
  standardLengthFeet: string;
  maxPayloadTons: string;
  iconKey: string;
  imageUrl: string;
  sortOrder: number;
}

export interface HandlingRequirementFormInput {
  code: string;
  nameAr: string;
  nameEn: string;
  appliesToAllVehicles: boolean;
  visibleToIndividualShipper: boolean;
  compatibleBodyTypeIds: string[];
  compatibleTrailerTypeIds: string[];
  mandatoryBodyTypeIds: string[];
  mandatoryTrailerTypeIds: string[];
  iconKey: string;
  sortOrder: number;
}

export interface VehiclesFieldError {
  field: string;
  messageKey: string;
}

export function getVehicleRowId(tab: VehiclesTabKey, row: AnyVehicleRow): string {
  switch (tab) {
    case 'presets':
      return (row as VehiclePresetDto).presetId;
    case 'trucks':
      return (row as TruckTypeDto).truckTypeId;
    case 'bodies':
      return (row as BodyTypeDto).bodyTypeId;
    case 'trailers':
      return (row as TrailerTypeDto).trailerTypeId;
    case 'handling':
      return (row as HandlingRequirementDto).requirementId;
  }
}

export function isVehicleRowProtected(
  tab: VehiclesTabKey,
  row: AnyVehicleRow,
): boolean {
  if (tab === 'trucks') {
    const tr = row as TruckTypeDto;
    return (
      tr.code.toUpperCase() === 'OTHER' ||
      tr.requiresCustomDescription ||
      tr.structuralCategory === 'Custom'
    );
  }
  if (tab === 'handling') {
    const h = row as HandlingRequirementDto;
    return h.code.toUpperCase() === 'OTHER' || h.requiresCustomDescription;
  }
  return false;
}

export function getIconOptionsForTab(
  kind: 'truck' | 'body' | 'trailer' | 'handling',
): readonly VehicleIconOption[] {
  switch (kind) {
    case 'truck':
      return TRUCK_ICON_OPTIONS;
    case 'body':
      return BODY_ICON_OPTIONS;
    case 'trailer':
      return TRAILER_ICON_OPTIONS;
    case 'handling':
      return HANDLING_ICON_OPTIONS;
  }
}
