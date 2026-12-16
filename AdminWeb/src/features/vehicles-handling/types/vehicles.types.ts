import type { AppIconName } from '../../../shared/components/icons/iconNames.ts';

export type VehiclesTabKey =
  | 'presets'
  | 'trucks'
  | 'bodies'
  | 'trailers'
  | 'handling';

export type TruckStructuralCategory = 'Rigid' | 'Articulated' | 'Custom';

export interface VehiclePresetDto {
  presetId: number;
  displayNameAr: string;
  displayNameEn: string;
  truckTypeId: number;
  bodyTypeId: number | null;
  trailerTypeId: number | null;
  visibleToIndividualShipper: boolean;
  iconKey?: AppIconName | string | null;
  imageUrl?: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface TruckTypeDto {
  truckTypeId: number;
  code: string;
  nameAr: string;
  nameEn: string;
  structuralCategory: TruckStructuralCategory;
  requiresCustomDescription: boolean;
  defaultMinPayloadTons: number | null;
  defaultMaxPayloadTons: number | null;
  axleCount: number | null;
  iconKey: AppIconName | string;
  imageUrl?: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface BodyTypeDto {
  bodyTypeId: number;
  code: string;
  nameAr: string;
  nameEn: string;
  requiresTemperatureControl: boolean;
  iconKey: AppIconName | string;
  imageUrl?: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface TrailerTypeDto {
  trailerTypeId: number;
  code: string;
  nameAr: string;
  nameEn: string;
  equivalentBodyTypeId: number | null;
  standardLengthFeet: number | null;
  maxPayloadTons: number;
  iconKey: AppIconName | string;
  imageUrl?: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface HandlingRequirementDto {
  requirementId: number;
  code: string;
  nameAr: string;
  nameEn: string;
  appliesToAllVehicles: boolean;
  requiresCustomDescription: boolean;
  visibleToIndividualShipper: boolean;
  compatibleBodyTypeIds: number[];
  iconKey: AppIconName | string;
  imageUrl?: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface VehicleVersionsMap {
  presets?: number;
  trucks?: number;
  bodies?: number;
  trailers?: number;
  handling?: number;
}

export interface VehiclePresetFormInput {
  displayNameAr: string;
  displayNameEn: string;
  truckTypeId: string;
  bodyTypeId: string;
  trailerTypeId: string;
  visibleToIndividualShipper: boolean;
  iconKey: AppIconName;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface TruckTypeFormInput {
  code: string;
  nameAr: string;
  nameEn: string;
  structuralCategory: TruckStructuralCategory;
  defaultMinPayloadTons: string;
  defaultMaxPayloadTons: string;
  axleCount: string;
  iconKey: AppIconName;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface BodyTypeFormInput {
  code: string;
  nameAr: string;
  nameEn: string;
  requiresTemperatureControl: boolean;
  iconKey: AppIconName;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface TrailerTypeFormInput {
  code: string;
  nameAr: string;
  nameEn: string;
  equivalentBodyTypeId: string;
  standardLengthFeet: string;
  maxPayloadTons: string;
  iconKey: AppIconName;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface HandlingRequirementFormInput {
  code: string;
  nameAr: string;
  nameEn: string;
  appliesToAllVehicles: boolean;
  visibleToIndividualShipper: boolean;
  compatibleBodyTypeIds: number[];
  iconKey: AppIconName;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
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

export interface VehiclesFilterState {
  search: string;
  chip: string;
  previewBodyId: string;
}

export interface VehiclesFieldError {
  field: string;
  messageKey: string;
}

export const VEHICLE_ICON_OPTIONS: readonly AppIconName[] = [
  'truck',
  'layers',
  'packageBox',
  'pallet',
  'crate',
  'bricks',
  'utensils',
  'flask',
  'shieldCheck',
  'sliders',
] as const;

const KNOWN_APP_ICONS = new Set<string>(VEHICLE_ICON_OPTIONS);

export function resolveVehicleAppIcon(
  iconKey?: string | null,
  fallback: AppIconName = 'truck',
): AppIconName {
  if (iconKey && KNOWN_APP_ICONS.has(iconKey)) {
    return iconKey as AppIconName;
  }
  return fallback;
}

export function getVehicleRowId(
  tab: VehiclesTabKey,
  row: AnyVehicleRow,
): number {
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
    const truck = row as TruckTypeDto;
    return (
      truck.requiresCustomDescription ||
      truck.code.toUpperCase() === 'OTHER' ||
      truck.structuralCategory === 'Custom'
    );
  }
  if (tab === 'handling') {
    const req = row as HandlingRequirementDto;
    return req.requiresCustomDescription || req.code.toUpperCase() === 'OTHER';
  }
  return false;
}
