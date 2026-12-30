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
  ownerDeliveryOtpCode: string | null;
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
  loadId: string;
  publicLoadNumber: string;
  claimCategory: string;
  claimSummary: string;
  claimedAmount: number | null;
  currencyCode: string;
  claimStatus: string;
  legalHoldApplied: boolean;
  investigationNotes: string | null;
  liableParty: string | null;
  approvedCompensationAmount: number | null;
  settlementChannel: string | null;
  decisionNotes: string | null;
  createdAtUtc: string;
}

export interface TripExecutionDetailDto {
  assignmentId: string;
  loadId: string;
  awardId: string;
  publicLoadNumber: string;
  providerAccountId: string;
  providerDisplayName: string;
  executionStatus: ExecutionStatus;
  assignedDriverName: string | null;
  assignedDriverPhone: string | null;
  assignedVehiclePlate: string | null;
  hasActiveException: boolean;
  latestExceptionCode: string | null;
  latestExceptionSummary: string | null;
  latestExceptionAtUtc: string | null;
  hasOpenDispute: boolean;
  hasActiveReversal: boolean;
  agreedFreightAmount: number;
  estimatedNetPayoutAmount: number;
  currencyCode: string;
  completedAtUtc: string | null;
  postClosureClaimDeadlineUtc: string | null;
  canFilePostClosureClaim: boolean;
  concurrencyVersion: number;
  deliveryProof: DeliveryProofSummaryDto;
  carrierReliability: CarrierReliabilityDto;
  timeline: ExecutionTimelineEventDto[];
  postClosureClaims: PostClosureClaimDto[];
  canSubmitRating?: boolean;
  existingRating?: TripRatingDto | null;
}
