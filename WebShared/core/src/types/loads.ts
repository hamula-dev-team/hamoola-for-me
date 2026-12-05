/**
 * Canonical Load Lifecycle Types aligned with DEC-BE-001 (2026-12-05).
 * Ready for Backend integration; currently backed by Frontend Mock Adapters.
 */

export type WeightUnit = 'KG' | 'Ton'
export type WeightPolicy = 'ItemizedWeightRequired' | 'EstimatedTotalWeightAllowed'
export type PricingMode = 'FixedPriceInstantBook' | 'OpenBidding'
export type TargetAudience = 'AllProviders' | 'TransportPartnersOnly' | 'IndependentDriversOnly'
export type LoadOriginKind = 'ShipperLoad' | 'TransportPartnerOutbound'

export type LoadStatus =
  | 'Draft'
  | 'Published'
  | 'Awarded'
  | 'PaymentExpired'
  | 'BiddingExpired'
  | 'BiddingClosed'
  | 'Assigned'
  | 'EnRouteToPickup'
  | 'ArrivedAtPickup'
  | 'LoadingStarted'
  | 'InTransit'
  | 'ArrivedAtDropoff'
  | 'DeliveredPendingConfirmation'
  | 'PendingAdminReview'
  | 'Completed'
  | 'Closed'
  | 'Archived'
  | 'AdminClosed'
  | 'Cancelled'

export type PublishingCycleStatus =
  | 'Active'
  | 'SuspendedByCommercialExpiry'
  | 'Awarded'
  | 'PaymentExpired'
  | 'Expired'
  | 'ClosedByOwner'
  | 'AdminClosed'
  | 'Cancelled'

export type SyncState = 'LocalDraftOnly' | 'Syncing' | 'Synced' | 'SyncFailed'

export interface CargoCategoryCatalogItem {
  id: string
  code: string
  nameAr: string
  weightPolicy: WeightPolicy
  isActive: boolean
  isOther?: boolean
  sortOrder: number
}

export const DEFAULT_CARGO_CATEGORY_CATALOG: CargoCategoryCatalogItem[] = [
  { id: 'cat-food', code: 'FoodAndConsumables', nameAr: 'مواد غذائية واستهلاكية', weightPolicy: 'ItemizedWeightRequired', isActive: true, sortOrder: 1 },
  { id: 'cat-agri', code: 'AgriculturalProducts', nameAr: 'منتجات زراعية (خضار وفواكه)', weightPolicy: 'ItemizedWeightRequired', isActive: true, sortOrder: 2 },
  { id: 'cat-const', code: 'ConstructionMaterials', nameAr: 'مواد بناء وإنشاءات (حديد، إسمنت، بلك)', weightPolicy: 'ItemizedWeightRequired', isActive: true, sortOrder: 3 },
  { id: 'cat-heavy', code: 'HeavyEquipment', nameAr: 'معدات وآليات ثقيلة', weightPolicy: 'ItemizedWeightRequired', isActive: true, sortOrder: 4 },
  { id: 'cat-general', code: 'GeneralCommercialGoods', nameAr: 'بضائع تجارية عامة / كراتين وطبليات', weightPolicy: 'ItemizedWeightRequired', isActive: true, sortOrder: 5 },
  { id: 'cat-furniture', code: 'FurnitureAndOffice', nameAr: 'أثاث منزلي ومكتبي', weightPolicy: 'EstimatedTotalWeightAllowed', isActive: true, sortOrder: 6 },
  { id: 'cat-personal', code: 'PersonalItems', nameAr: 'أغراض شخصية ومتنوعة', weightPolicy: 'EstimatedTotalWeightAllowed', isActive: true, sortOrder: 7 },
  { id: 'cat-other', code: 'Other', nameAr: 'أخرى (Other)', weightPolicy: 'EstimatedTotalWeightAllowed', isActive: true, isOther: true, sortOrder: 8 },
]

export interface LoadLocationPoint {
  cityId: string
  cityName: string
  addressLine?: string | null
  latitude?: number | null
  longitude?: number | null
  locationLandmarkNotes?: string | null
  contactName?: string | null
  contactPhone?: string | null
}

export interface LoadItem {
  id: string
  name: string
  description?: string | null
  quantity?: number | null
  quantityUnit?: string | null
  inputWeightValue?: number | null
  inputWeightUnit?: WeightUnit | null
  itemTotalWeightKg?: number | null
}

export interface CanPublishEligibilityResult {
  canPublish: boolean
  reasonCode: string | null
  safeMessage: string | null
}

export interface LoadOfferRevision {
  revisionNumber: number
  priceSar: number
  proposedTruckType?: string | null
  notes?: string | null
  changeReason?: string | null
  revisedAtUtc: string
}

export interface LoadOffer {
  id: string
  loadId: string
  cycleId: string
  providerAccountId: string
  providerDisplayName: string
  providerType: 'TransportPartner' | 'IndependentDriver'
  priceSar: number
  commissionRatePercent: number
  commissionAmountSar: number
  netPayoutSar: number
  proposedTruckType?: string | null
  notes?: string | null
  status: 'Pending' | 'Accepted' | 'Withdrawn' | 'Rejected' | 'Expired'
  version: number
  isModified: boolean
  revisions: LoadOfferRevision[]
  submittedAtUtc: string
}

export interface EscrowSummary {
  status: 'NotRequired' | 'PendingConfirmation' | 'Reserved' | 'CompensationPending' | 'Released' | 'Refunded'
  ownerAccountId: string
  grossAmountSar: number
  commissionAmountSar: number
  netPayoutSar: number
  availableWalletBalanceSar: number
  deadlineAtUtc?: string | null
  ledgerReferenceId?: string | null
}

export interface LoadRecord {
  id: string
  code: string
  ownerAccountId: string
  actorUserId: string
  originKind: LoadOriginKind
  title: string
  categoryCode: string
  otherCategoryDescription?: string | null
  weightPolicy: WeightPolicy
  estimatedInputWeightValue?: number | null
  estimatedInputWeightUnit?: WeightUnit | null
  estimatedTotalWeightKg?: number | null
  totalWeightKg: number
  isWeightComplete: boolean
  items: LoadItem[]
  pickup: LoadLocationPoint
  dropoff: LoadLocationPoint
  preferredTruckType?: string | null
  allowCarrierTruckSuggestion?: boolean
  pickupWindowStartUtc?: string | null
  pickupWindowEndUtc?: string | null
  biddingDeadlineUtc?: string | null
  pricingMode: PricingMode
  fixedPriceSar?: number | null
  indicativeBudgetSar?: number | null
  targetAudience: TargetAudience
  status: LoadStatus
  syncState: SyncState
  activeCycleNumber: number
  activeCycleId?: string | null
  activeCycleStatus?: PublishingCycleStatus | null
  hasActiveHold?: boolean
  holdReasonCode?: string | null
  awardedProviderName?: string | null
  assignedDriverName?: string | null
  assignedVehiclePlate?: string | null
  externalClientName?: string | null
  externalClientPhone?: string | null
  externalReferenceCode?: string | null
  escrow?: EscrowSummary | null
  offers: LoadOffer[]
  ratingSubmitted?: boolean
  createdAtUtc: string
  updatedAtUtc: string
}
