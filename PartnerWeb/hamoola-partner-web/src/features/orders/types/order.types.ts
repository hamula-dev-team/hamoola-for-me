// ─── UI-Phase-06: Transport Requests Domain Types (Decisions 005, 024–034, FIN-CUR-01, FIN-SEQ-01, OPR-ASN-01, OPR-TRK-01) ───

export type OrdersWorkspaceTab = 'incoming' | 'published' | 'assigned'

export type DispatchTargetPath =
  | 'SpecificOffice'
  | 'AllOffices'
  | 'AllDrivers'
  | 'SpecificDriver'

export type CurrencyCode = 'YER' | 'SAR' | 'USD'

export type FinalAgreementRejectionReasonCode =
  | 'unsuitable_schedule'
  | 'unsuitable_requirements'
  | 'unsuitable_price'
  | 'unsuitable_terms'
  | 'transport_cancelled'
  | 'other'

export interface RejectionReasonOption {
  code: FinalAgreementRejectionReasonCode
  label: string
  requiresNote: boolean
}

export const APPROVED_REJECTION_REASONS: RejectionReasonOption[] = [
  { code: 'unsuitable_schedule', label: 'موعد النقل غير مناسب.', requiresNote: false },
  { code: 'unsuitable_requirements', label: 'متطلبات النقل غير مناسبة.', requiresNote: false },
  { code: 'unsuitable_price', label: 'السعر أو التكاليف غير مناسبة.', requiresNote: false },
  { code: 'unsuitable_terms', label: 'شروط الاتفاق غير مناسبة.', requiresNote: false },
  { code: 'transport_cancelled', label: 'تم إلغاء الحاجة للنقل.', requiresNote: false },
  { code: 'other', label: 'سبب آخر.', requiresNote: true },
]

// ─── Tab 1: Incoming Requests (SpecificOffice & AllOffices / «جميع المكاتب») ───

export type IncomingRequestStatus =
  | 'AwaitingOfficeResponse'
  | 'AcceptedPendingConfirmation'
  | 'DeclinedByOffice'
  | 'OpenForBids'
  | 'BidSubmitted'
  | 'UnderAgreementReview'
  | 'Agreed'
  | 'RejectedAtConfirmation'
  | 'ClosedByOtherAssignment'
  | 'Expired'

export interface OfficeSubmittedBid {
  id: string
  amount: number
  currency: CurrencyCode
  submittedAt: string
  note?: string
}

export interface IncomingCompetingBid {
  id: string
  bidderLabel: string
  bidderKind: 'TransportOffice' | 'TransportCompany'
  amount: number
  currency: CurrencyCode
  submittedAt: string
  isOurBid?: boolean
  statusLabel: string
}

export interface RejectionFeedback {
  reasonCode: FinalAgreementRejectionReasonCode
  reasonLabel: string
  note?: string
  rejectedAt: string
}

export interface IncomingRequestItem {
  id: string
  path: 'SpecificOffice' | 'AllOffices'
  pathLabel: string
  requesterType: 'Merchant' | 'Customer'
  requesterName: string
  requesterCity: string
  requesterVerified: boolean
  cargoTitle: string
  cargoCategory: string
  weightDisplay: string
  quantityDisplay: string
  vehicleType: string
  bodyType: string
  pickupCity: string
  pickupAddress: string
  dropoffCity: string
  dropoffAddress: string
  distanceKm: number
  loadingDate: string
  deliveryDate: string
  expectedDuration: string
  pricingMode: 'FixedPreSet' | 'IndicativeBudget'
  priceAmount: number
  currency: CurrencyCode
  termsSummary: string
  podRequirements: string[]
  deadlineLabel: string
  deadlineHoursRemaining: number
  publishedAtLabel: string
  status: IncomingRequestStatus
  officeBid?: OfficeSubmittedBid
  competingBidsCount: number
  competingBidsPreview?: IncomingCompetingBid[]
  rejectionFeedback?: RejectionFeedback
  dispatchCompletedTo?: 'independent_published' | 'internal_assigned'
  linkedReferenceId?: string
}

// ─── Tab 2: Published Requests to Independent Drivers (AllDrivers & SpecificDriver) ───

export type PublishedRequestStatus =
  | 'AwaitingDriverResponse'
  | 'RequiresDriverReResponse'
  | 'OpenForOffers'
  | 'UnderAgreementReview'
  | 'PendingFinalConfirmation'
  | 'Agreed'
  | 'DeclinedByDriver'
  | 'RejectedAtConfirmation'
  | 'Cancelled'
  | 'Expired'

export type DriverOfferLifecycleStatus =
  | 'Submitted'
  | 'UnderAgreementReview'
  | 'Confirmed'
  | 'Rejected'
  | 'ClosedByOtherAssignment'
  | 'ExpiredDueToRequestModification'

export interface PublishedDriverBid {
  id: string
  driverId: string
  driverName: string
  driverPhone: string
  vehicleType: string
  plateNumber: string
  isEndorsed: boolean
  completedTrips: number
  amount: number
  currency: CurrencyCode
  note?: string
  submittedAt: string
  status: DriverOfferLifecycleStatus
  rejectionFeedback?: RejectionFeedback
}

export interface RequestEditDelta {
  fieldLabel: string
  beforeValue: string
  afterValue: string
}

export interface RequestEditLogEntry {
  id: string
  version: number
  editedAt: string
  changedFields: RequestEditDelta[]
  impactSummary: string
  invalidatedResponses: boolean
}

export interface TargetDriverSummary {
  id: string
  name: string
  phone: string
  vehicleType: string
  plateNumber: string
  isVerified: boolean
  isEndorsed: boolean
  completedTrips: number
}

export interface PublishedDriverRequestItem {
  id: string
  targetPath: 'AllDrivers' | 'SpecificDriver'
  targetPathLabel: string
  sourceIncomingId?: string
  cargoTitle: string
  cargoCategory: string
  weightDisplay: string
  vehicleType: string
  bodyType: string
  pickupCity: string
  pickupAddress: string
  dropoffCity: string
  dropoffAddress: string
  distanceKm: number
  loadingDate: string
  expectedDuration: string
  pricingMode: 'FixedPreSet' | 'IndicativeBudget'
  budgetAmount: number
  currency: CurrencyCode
  handlingTerms: string
  notes?: string
  targetDriver?: TargetDriverSummary
  specificDriverResponse?: 'Pending' | 'Accepted' | 'Declined' | 'InvalidatedByEdit'
  specificDriverRespondedAt?: string
  requiresDriverReResponse: boolean
  deadlineLabel: string
  deadlineHoursRemaining: number
  publishedAtLabel: string
  version: number
  status: PublishedRequestStatus
  offers: PublishedDriverBid[]
  preliminaryOfferId?: string
  rejectionFeedback?: RejectionFeedback
  editHistory: RequestEditLogEntry[]
  linkedOperationId?: string
}

// ─── Tab 3: Assigned Operations (IndependentDriver vs InternalDriver) ───

export type AssignedDriverKind = 'IndependentDriver' | 'InternalDriver'

export type OperationExecutionStatus =
  | 'AwaitingPickup'
  | 'InTransit'
  | 'DeliveredPendingRecipient'
  | 'Completed'
  | 'CancelledPrePickup'

export interface EscrowReserveInfo {
  requiredAmount: number
  reservedAmount: number
  currency: CurrencyCode
  isFullyReserved: boolean
  payoutScheduleLabel: string
}

export interface UnitChangeRequestInfo {
  id: string
  status: 'PendingPlatformValidation' | 'EmergencyAdminReview' | 'Approved' | 'Rejected'
  reason: string
  requestedUnitLabel: string
  requestedPlate: string
  submittedAt: string
}

export interface OperationTimelineEntry {
  id: string
  time: string
  title: string
  actor: string
}

export interface AssignedOperationItem {
  id: string
  sourceRequestId: string
  cargoTitle: string
  weightDisplay: string
  pickupCity: string
  pickupAddress: string
  dropoffCity: string
  dropoffAddress: string
  loadingDate: string
  agreedPrice: number
  currency: CurrencyCode
  driverKind: AssignedDriverKind
  sourcePathLabel: string
  driver: {
    id: string
    name: string
    phone: string
    accountBadgeLabel: string
    isEndorsed?: boolean
  }
  vehicle: {
    id: string
    kind: 'SingleTruck' | 'TractorWithTrailer'
    label: string
    plateNumber: string
    trailerPlateNumber?: string
    ownershipLabel: string
  }
  executionStatus: OperationExecutionStatus
  escrowStatus?: EscrowReserveInfo
  unitChangeRequest?: UnitChangeRequestInfo
  cancellationReason?: string
  timeline: OperationTimelineEntry[]
  trackingStatusLabel: string
}

// ─── Catalog Models for Direct Internal Assignment & Unit Change ───

export interface FacilityInternalDriver {
  id: string
  name: string
  phone: string
  licenseCategory: string
  isAvailable: boolean
}

export interface FacilityManagedVehicle {
  id: string
  label: string
  vehicleType: string
  kind: 'SingleTruck' | 'TractorWithTrailer'
  plateNumber: string
  trailerPlateNumber?: string
  maxPayloadTons: number
  isAvailable: boolean
}

// ─── Legacy Compatibility Exports for officeMockStore & HomePage ───

export type TransportOrderStatus =
  | 'DRAFT'
  | 'PUBLISHED'
  | 'PENDING_OFFERS'
  | 'AVAILABLE'
  | 'OFFERS_RECEIVED'
  | 'BID_SUBMITTED'
  | 'OFFICE_SELECTED'
  | 'PENDING_DRIVER'
  | 'DRIVER_ASSIGNED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'

export type OrderCategoryTab = 'my_requests' | 'available_requests' | 'drafts'

export interface DriverOffer {
  id: string
  driverId: string
  driverName: string
  driverPhone: string
  rating: number
  completedTrips: number
  vehicleType: string
  vehicleModel: string
  plateNumber: string
  amount: number
  currency: string
  note?: string
  status: 'pending' | 'accepted' | 'rejected' | 'selected_pending'
  createdAt: string
}

export interface AssignmentAttempt {
  attemptNumber: number
  driverName: string
  offeredPrice: number
  currency: string
  status: 'pending' | 'accepted' | 'rejected'
  reason?: string
  timestamp: string
}

export interface TransportOrder {
  id: string
  orderType: OrderCategoryTab
  title: string
  cargoType: string
  weight: string
  cargoDetails: string
  vehicleType: string
  bodyType?: string
  pickupCity: string
  pickupAddress: string
  pickupLocation?: {
    latitude: number
    longitude: number
  }
  destCity: string
  destinationAddress: string
  deliveryLocation?: {
    latitude: number
    longitude: number
  }
  distanceKm?: number
  loadingDate: string
  timeSlot?: string
  price: number
  priceMin?: number
  priceMax?: number
  agreedPriceWithMerchant?: number
  currency: string
  status: TransportOrderStatus
  statusLabel?: string
  offersCount: number
  merchantName?: string
  merchantCity?: string
  merchantPhone?: string
  merchantRating?: number
  merchantVerified?: boolean
  publishTarget: 'network' | 'offices_only' | 'all_qualified' | 'specific_driver'
  publishTargetLabel: string
  specificDriverName?: string
  specificDriverId?: string
  assignedDriver?: {
    id: string
    name: string
    phone: string
    vehicleType?: string
    plateNumber?: string
    price: number
    currency: string
    status: string
  }
  submittedOffer?: {
    amount: number
    currency: string
    submittedAt: string
    notes: string
  }
  notes?: string
  createdAt: string
  updatedAt: string
  offers: DriverOffer[]
  assignmentAttempts: AssignmentAttempt[]
}
