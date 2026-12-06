import type { CargoLocationSnapshot, RouteScope } from './geo.types'

/**
 * Approved launch currencies (FIN-CUR-01): YER, SAR, USD only. OMR excluded.
 */
export type LaunchCurrency = 'YER' | 'SAR' | 'USD'

export type CargoOriginKind =
  | 'merchant_market'
  | 'merchant_private'
  | 'office_self_created'

export type CargoThermalRequirement = 'Standard' | 'Refrigerated' | 'Frozen' | 'Perishable'

export type CargoPackagingType = 'Bulk' | 'Palletized' | 'Cartons' | 'Bags' | 'Containers' | 'Other'

export type CargoHandlingMethod = 'Manual' | 'Forklift' | 'Crane' | 'Pump' | 'Other'

export type CargoEntityStatus =
  | 'Draft'
  | 'PublishedPublic'
  | 'PublishedPrivate'
  | 'ActiveWithOffers'
  | 'UnderReview'
  | 'Agreed'
  | 'Cancelled'
  | 'Expired'

export interface CargoDimensions {
  length: number
  width: number
  height: number
  unit: 'cm' | 'm'
}

export interface CargoMediaItem {
  id: string
  kind: 'cargo_photo' | 'supporting_pdf'
  fileName: string
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf'
  sizeBytes: number
  previewUrl?: string
}

export interface CargoRecord {
  id: string
  cargoCode: string
  originKind: CargoOriginKind
  createdByLabel: string
  merchantOrOwnerName: string
  categoryLabel: string
  cargoTitle: string
  quantity: number
  quantityUnit: string
  weightTons: number
  isWeightEstimated: boolean
  packagingType: CargoPackagingType
  packagingOtherText?: string
  thermalRequirement: CargoThermalRequirement
  isHazardous: boolean
  handlingMethod: CargoHandlingMethod
  handlingOtherText?: string
  dimensions?: CargoDimensions
  proposedBudgetAmount?: number
  proposedBudgetCurrency?: LaunchCurrency
  requiredVehicleTypeLabel: string
  routeScope: RouteScope
  borderCrossingName?: string
  pickup: CargoLocationSnapshot
  delivery: CargoLocationSnapshot
  readyDateIso: string
  loadingDateIso: string
  deliveryDateIso: string
  notes?: string
  attachments: CargoMediaItem[]
  status: CargoEntityStatus
  createdAtLabel: string
  updatedAtLabel: string
}
