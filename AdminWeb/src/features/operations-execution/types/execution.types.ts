export type ExecutionStatus =
  | 'PendingAssignment'
  | 'Assigned'
  | 'EnRouteToPickup'
  | 'ArrivedAtPickup'
  | 'LoadingStarted'
  | 'InTransit'
  | 'ArrivedAtDropoff'
  | 'DeliveryProofPending'
  | 'Delivered'
  | 'Completed'
  | 'CancelledByReversal'
  | 'TerminatedByAdmin';

export interface ExecutionTimelineEventDto {
  eventId: string;
  eventType: string;
  fromStatus: string | null;
  toStatus: string | null;
  actorRole: string;
  eventCode: string | null;
  eventNotes: string | null;
  occurredAtUtc: string;
}

export interface DeliveryEvidenceFileDto {
  fileId: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  uploadedAtUtc: string;
  legalHoldActive: boolean;
}

export interface DeliveryProofSummaryDto {
  deliveryProofId: string;
  proofStatus: string;
  hasOtpIssued: boolean;
  otpExpiresAtUtc: string | null;
  otpAttemptCount: number;
  otpMaxAttempts: number;
  isOtpLocked: boolean;
  isOtpVerified: boolean;
  otpVerifiedAtUtc: string | null;
  receiverName: string | null;
  receiverPhone: string | null;
  deliveryNotes: string | null;
  evidenceFiles: DeliveryEvidenceFileDto[];
  submittedAtUtc: string | null;
  shipperConfirmationDeadlineUtc: string | null;
  confirmedAtUtc: string | null;
  confirmedByRole: string | null;
  adminOverrideReason: string | null;
  escrowReleaseCommitId: string | null;
  escrowReleasedAtUtc: string | null;
  releasedNetPayoutAmount: number | null;
  releasedPlatformFeeAmount: number | null;
  releasedCurrencyCode: string | null;
}

export interface CarrierReliabilityDto {
  providerAccountId: string;
  resolvedTripsCount: number;
  completedTripsCount: number;
  providerFaultCancellationsCount: number;
  cleanEpodTripsCount: number;
  providerFaultClaimsCount: number;
  minimumTripsRequired: number;
  isSampleSufficient: boolean;
  completionRatePercent: number | null;
  cleanEpodRatePercent: number | null;
  reliabilityTier?: string;
  publishedRatingsCount?: number;
  minimumRatingsRequired?: number;
  isRatingSampleSufficient?: boolean;
  averageRating?: number | null;
}

export interface TripRatingDto {
  ratingId: string;
  assignmentId: string;
  loadId: string;
  publicLoadNumber: string;
  raterAccountId: string;
  raterDisplayName: string | null;
  ratedProviderAccountId: string;
  providerDisplayName: string | null;
  overallStars: number;
  operationalTags: string[];
  commentText: string | null;
  moderationStatus: 'Published' | 'HeldForModeration' | 'HiddenByAdmin' | string;
  autoHeldReason: string | null;
  moderationReason: string | null;
  moderatedAtUtc: string | null;
  createdAtUtc: string;
}

export interface PostClosureClaimDto {
  claimId: string;
  claimCode: string;
  assignmentId: string;
  loadId: string;
  awardId: string;
  publicLoadNumber: string;
  filedByAccountId: string;
  filedByRole: string;
  againstAccountId: string;
  filedByDisplayName: string | null;
  againstDisplayName: string | null;
  claimCategory: string;
  claimSummary: string;
  claimedAmount: number | null;
  currencyCode: string;
  evidenceFiles: DeliveryEvidenceFileDto[];
  claimStatus: string;
  legalHoldApplied: boolean;
  investigationNotes: string | null;
  investigatedAtUtc: string | null;
  liableParty: string | null;
  approvedCompensationAmount: number | null;
  settlementChannel: string | null;
  securityDepositCaseId: string | null;
  decisionNotes: string | null;
  decidedAtUtc: string | null;
  concurrencyVersion: number;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface TripAssignmentSummaryDto {
  assignmentId: string;
  loadId: string;
  awardId: string;
  publicLoadNumber: string;
  ownerAccountId: string;
  ownerDisplayName: string;
  providerAccountId: string;
  providerDisplayName: string;
  providerType: string;
  executionStatus: ExecutionStatus;
  assignedDriverName: string | null;
  assignedDriverPhone: string | null;
  assignedVehiclePlate: string | null;
  hasActiveException: boolean;
  latestExceptionCode: string | null;
  latestExceptionSummary: string | null;
  latestExceptionAtUtc: string | null;
  proofStatus: string;
  hasOpenDispute: boolean;
  hasActiveReversal: boolean;
  agreedFreightAmount: number;
  estimatedNetPayoutAmount: number;
  currencyCode: string;
  pickupWindowStartUtc: string | null;
  deliveryDeadlineUtc: string | null;
  completedAtUtc: string | null;
  concurrencyVersion: number;
  updatedAtUtc: string;
  originDisplayAr?: string | null;
  originDisplayEn?: string | null;
  destinationDisplayAr?: string | null;
  destinationDisplayEn?: string | null;
  cargoCategoryAr?: string | null;
  cargoCategoryEn?: string | null;
  estimatedTotalWeightKg?: number | null;
  truckSpecAr?: string | null;
  truckSpecEn?: string | null;
}

export interface CurrencySettlementVolumeDto {
  currencyCode: string;
  completedTripsCount: number;
  totalAgreedFreightAmount: number;
  totalNetPayoutAmount: number;
}

export interface AdminExecutiveExecutionSummaryDto {
  activeTripsCount: number;
  pendingAssignmentCount: number;
  inTransitCount: number;
  activeExceptionsCount: number;
  openPostClosureClaimsCount: number;
  heldRatingsCount: number;
  completedTripsCount: number;
  cleanEpodTripsCount: number;
  cleanEpodRatePercent: number | null;
  settledByCurrency: CurrencySettlementVolumeDto[];
}

export interface TripExecutionDetailDto {
  assignmentId: string;
  loadId: string;
  awardId: string;
  escrowOperationId: string;
  publicLoadNumber: string;
  ownerAccountId: string;
  ownerDisplayName: string;
  providerAccountId: string;
  providerDisplayName: string;
  providerType: string;
  executionStatus: ExecutionStatus;
  assignedDriverName: string | null;
  assignedDriverPhone: string | null;
  assignedVehiclePlate: string | null;
  reassignmentCount: number;
  hasActiveException: boolean;
  latestExceptionCode: string | null;
  latestExceptionSummary: string | null;
  latestExceptionAtUtc: string | null;
  hasOpenDispute: boolean;
  hasActiveReversal: boolean;
  agreedFreightAmount: number;
  estimatedNetPayoutAmount: number;
  currencyCode: string;
  pickupWindowStartUtc?: string | null;
  deliveryDeadlineUtc?: string | null;
  completedAtUtc: string | null;
  concurrencyVersion: number;
  deliveryProof: DeliveryProofSummaryDto;
  carrierReliability: CarrierReliabilityDto;
  timeline: ExecutionTimelineEventDto[];
  postClosureClaims: PostClosureClaimDto[];
  originDisplayAr?: string | null;
  originDisplayEn?: string | null;
  destinationDisplayAr?: string | null;
  destinationDisplayEn?: string | null;
  cargoCategoryAr?: string | null;
  cargoCategoryEn?: string | null;
  estimatedTotalWeightKg?: number | null;
  truckSpecAr?: string | null;
  truckSpecEn?: string | null;
}
