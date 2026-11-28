import type { LaunchCurrency } from './cargo.types'

/**
 * Approved target paths (Decisions 030 & 034):
 * - AllOffices: merchant public broadcast (UI label: «جميع المكاتب»)
 * - SpecificOffice: merchant private direct dispatch (24h response)
 * - AllDrivers: office self-created public broadcast to independent drivers
 * - EndorsedNetworkDriver: office dispatch to endorsed network driver (15m default)
 * - SpecificDriver: office dispatch to specific external independent driver (24h default per 030/034)
 */
export type PublicationTargetPath =
  | 'AllOffices'
  | 'SpecificOffice'
  | 'AllDrivers'
  | 'EndorsedNetworkDriver'
  | 'SpecificDriver'

export type PublicationStatus =
  | 'Open'
  | 'UnderAgreementReview'
  | 'ClosedAgreed'
  | 'Cancelled'
  | 'Expired'

export interface PublicationRecord {
  id: string
  cargoId: string
  targetPath: PublicationTargetPath
  status: PublicationStatus
  /** 24h = 1440m (SpecificOffice / SpecificDriver), 15m (Network Driver / Oper §6) */
  responseTimeoutMinutes?: number
  deadlineLabel?: string
  publishedAtLabel: string
}

/**
 * List 1 (strictly separate): Office's submitted offers on incoming Merchant Market cargos.
 * Zero counter-offers or negotiation rounds (Decision 005).
 */
export type OfficeMarketOfferStatus =
  | 'Submitted'
  | 'UnderAgreementReview'
  | 'Confirmed'
  | 'Rejected'
  | 'ClosedByOtherAssignment'
  | 'ClosedByCancellation'
  | 'Withdrawn'

export interface OfficeMarketOffer {
  id: string
  cargoId: string
  publicationId: string
  offeredAmount: number
  currency: LaunchCurrency
  note?: string
  status: OfficeMarketOfferStatus
  submittedAtLabel: string
}

/**
 * Incoming Private Cargo response (Decision 005 & 030):
 * Accept or Decline ONLY (no counter-offer or price modification).
 */
export type PrivateIncomingResponseState =
  | 'PendingOfficeResponse'
  | 'AcceptedAwaitingOwnerConfirm'
  | 'DeclinedByOffice'
  | 'Expired'

export interface PrivateIncomingDispatch {
  id: string
  cargoId: string
  publicationId: string
  fixedAmount: number
  currency: LaunchCurrency
  responseState: PrivateIncomingResponseState
  expiresInLabel: string
  declineReasonCode?: FinalAgreementRejectionReasonCode
  declineNote?: string
}

/**
 * List 2 (strictly separate): Independent Drivers' offers on Office self-created cargos («حمولاتي»).
 */
export type DriverBidOfferStatus =
  | 'Submitted'
  | 'UnderAgreementReview'
  | 'Confirmed'
  | 'Rejected'
  | 'ExpiredDueToRequestModification'
  | 'ClosedByOtherAssignment'
  | 'ClosedByCancellation'

export interface IndependentDriverBid {
  id: string
  cargoId: string
  publicationId: string
  driverId: string
  driverName: string
  driverPhoneMasked: string
  isEndorsedInNetwork: boolean
  vehicleSummary: string
  offeredAmount: number
  currency: LaunchCurrency
  note?: string
  status: DriverBidOfferStatus
  submittedAtLabel: string
}

/**
 * Decision 033: Closed 6-reason list for rejecting Final Agreement Confirmation.
 * Note is optional for 1-5 and MANDATORY when code === 'other'.
 */
export type FinalAgreementRejectionReasonCode =
  | 'unsuitable_schedule'
  | 'unsuitable_requirements'
  | 'unsuitable_price_or_costs'
  | 'unsuitable_terms'
  | 'transport_no_longer_needed'
  | 'other'

export const FINAL_AGREEMENT_REJECTION_REASONS: ReadonlyArray<{
  code: FinalAgreementRejectionReasonCode
  labelAr: string
  requiresMandatoryNote: boolean
}> = [
  { code: 'unsuitable_schedule', labelAr: 'موعد النقل غير مناسب.', requiresMandatoryNote: false },
  { code: 'unsuitable_requirements', labelAr: 'متطلبات النقل غير مناسبة.', requiresMandatoryNote: false },
  { code: 'unsuitable_price_or_costs', labelAr: 'السعر أو التكاليف غير مناسبة.', requiresMandatoryNote: false },
  { code: 'unsuitable_terms', labelAr: 'شروط الاتفاق غير مناسبة.', requiresMandatoryNote: false },
  { code: 'transport_no_longer_needed', labelAr: 'تم إلغاء الحاجة للنقل.', requiresMandatoryNote: false },
  { code: 'other', labelAr: 'سبب آخر.', requiresMandatoryNote: true },
]
