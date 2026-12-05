import type { VerificationStatus } from '@hamoola/web-core'

export type CurrencyCode = 'SAR' | 'YER' | 'USD'

export type PublishChannel =
  | 'AllOffices'
  | 'AllDrivers'
  | 'SpecificOffice'
  | 'SpecificDriver'

export type CargoStatus =
  | 'Draft'
  | 'Published'
  | 'OfferUnderReview'
  | 'Assigned'
  | 'InTransit'
  | 'Completed'
  | 'Cancelled'

export type OfferStatus =
  | 'Pending'
  | 'UnderAgreementReview'
  | 'Accepted'
  | 'Rejected'
  | 'ClosedByOtherAssignment'

export type ProviderKind = 'TransportOffice' | 'TransportCompany' | 'IndependentDriver'

export type TrackingStageKey =
  | 'Assigned'
  | 'WaitingLoading'
  | 'Loaded'
  | 'InTransit'
  | 'AtDestination'
  | 'Delivered'

export type RejectionReasonCode =
  | 'PRICE_HIGH'
  | 'TIMELINE_UNSUITABLE'
  | 'PROVIDER_RATING_CONCERN'
  | 'CARGO_DETAILS_CHANGED'
  | 'OTHER_OFFER_SELECTED'
  | 'NO_LONGER_NEEDED'

export interface CommercialCompanyProfile {
  companyId: string
  accountType: 'CompanyMerchant'
  companyName: string
  representativeName: string
  phoneNumber: string
  commercialRegistryNumber: string
  legalForm: string
  businessActivity: string
  taxNumber?: string
  city: string
  address: string
  verificationStatus: VerificationStatus
}

export interface CommercialSettings {
  defaultCurrency: CurrencyCode
  requirePodBeforeRelease: boolean
  receiveSmsAlerts: boolean
  receiveOfferPushAlerts: boolean
}

export interface CargoDraftInput {
  title: string
  category: string
  weightKg: number
  isWeightEstimated: boolean
  quantity: number
  unit: string
  packagingType: string
  temperatureControl: 'Ambient' | 'Chilled' | 'Frozen' | 'Ventilated'
  isHazardous: boolean
  notes: string
  pickupCity: string
  pickupAddress: string
  dropoffCity: string
  dropoffAddress: string
  pickupWindowStart: string
  expectedDeliveryDate: string
  publishChannel: PublishChannel
  targetProviderName?: string
  currency: CurrencyCode
  targetBudget: number
  podRequired: boolean
  attachments: string[]
}

export interface CommercialCargo extends CargoDraftInput {
  id: string
  referenceCode: string
  status: CargoStatus
  createdAtIso: string
  updatedAtIso: string
  expiresAtIso?: string
  offersCount: number
  assignedOrderId?: string
}

export interface CargoOffer {
  id: string
  cargoId: string
  cargoCode: string
  cargoTitle: string
  providerName: string
  providerKind: ProviderKind
  providerCity: string
  providerRating: number
  completedTripsCount: number
  priceAmount: number
  currency: CurrencyCode
  estimatedTransitHours: number
  proposedPickupDate: string
  vehicleSummary: string
  notes: string
  status: OfferStatus
  rejectionReasonCode?: RejectionReasonCode
  rejectionNote?: string
  submittedAtIso: string
}

export interface TrackingTimelineEvent {
  stage: TrackingStageKey
  title: string
  description: string
  location: string
  timestampIso: string | null
  completed: boolean
  current: boolean
}

export interface CommercialOrder {
  id: string
  orderNumber: string
  cargoId: string
  cargoCode: string
  cargoTitle: string
  offerId: string
  providerName: string
  providerKind: ProviderKind
  driverName: string
  driverPhone: string
  vehiclePlate: string
  pickupCity: string
  dropoffCity: string
  agreedPrice: number
  currency: CurrencyCode
  reservedBalance: number
  podVerified: boolean
  podDocumentLabel?: string
  currentStage: TrackingStageKey
  timeline: TrackingTimelineEvent[]
  createdAtIso: string
}

export interface CommercialNotification {
  id: string
  title: string
  body: string
  createdAtIso: string
  unread: boolean
  targetHref?: string
}
