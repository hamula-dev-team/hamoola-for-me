import type { AppIconName } from '../../../shared/components/icons/iconNames.ts';

export type CargoTabKey = 'cargo' | 'units' | 'packaging' | 'documents';

export type MeasurementUnitCategory = 'Weight' | 'Volume';

export interface CatalogVersionsMap {
  CARGO_CATEGORIES?: number;
  MEASUREMENT_UNITS?: number;
  PACKAGING_UNITS?: number;
  DOCUMENT_TYPES?: number;
}

export interface CargoCategoryDto {
  cargoCategoryId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  visibleToIndividualShipper: boolean;
  requiresCustomDescription: boolean;
  isRestrictedOrHazardous: boolean;
  isPhotoRequired: boolean;
  iconKey: string;
  mediaUrl?: string | null;
  sortOrder: number;
  isActive: boolean;
  xmin?: string;
}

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
  xmin?: string;
}

export interface PackagingUnitDto {
  packagingUnitId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  requiresCustomDescription: boolean;
  visibleToIndividualShipper: boolean;
  iconKey: string;
  mediaUrl?: string | null;
  sortOrder: number;
  isActive: boolean;
  xmin?: string;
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
  xmin?: string;
}

export interface CargoCategoryFormInput {
  code: string;
  nameAr: string;
  nameEn: string;
  iconKey: string;
  mediaUrl: string;
  visibleToIndividualShipper: boolean;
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
  mediaUrl: string;
  visibleToIndividualShipper: boolean;
  sortOrder: number;
}

export const CARGO_ICON_OPTIONS: Array<{ key: string; icon: AppIconName }> = [
  { key: 'FOOD', icon: 'utensils' },
  { key: 'CONSTRUCTION', icon: 'bricks' },
  { key: 'CHEMICALS', icon: 'flask' },
  { key: 'FURNITURE', icon: 'sofa' },
  { key: 'AGRICULTURE', icon: 'wheat' },
  { key: 'GENERAL_CARGO', icon: 'packageBox' },
  { key: 'TRUCK_LOAD', icon: 'truck' },
  { key: 'OTHER', icon: 'moreDots' },
];

export const PACKAGING_ICON_OPTIONS: Array<{ key: string; icon: AppIconName }> = [
  { key: 'CARTON', icon: 'packageBox' },
  { key: 'BAG', icon: 'bag' },
  { key: 'PALLET', icon: 'pallet' },
  { key: 'BARREL', icon: 'barrel' },
  { key: 'CRATE', icon: 'crate' },
  { key: 'PIECE', icon: 'layers' },
  { key: 'OTHER', icon: 'moreDots' },
];

export function resolveCatalogAppIcon(
  iconKey: string | undefined,
  fallback: AppIconName = 'packageBox',
): AppIconName {
  const normalized = (iconKey ?? '').trim().toUpperCase();
  const match = [...CARGO_ICON_OPTIONS, ...PACKAGING_ICON_OPTIONS].find(
    (entry) => entry.key === normalized,
  );
  return match?.icon ?? fallback;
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
