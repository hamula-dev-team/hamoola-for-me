export type LoadsMarketplaceTabKey = 'loads' | 'reversals' | 'disputes';

export type LoadStatus =
  | 'Draft'
  | 'Published'
  | 'Suspended'
  | 'EscrowFunded'
  | 'InTransit'
  | 'Completed'
  | 'Cancelled'
  | 'Disputed';

export type CycleStatus =
  | 'Published'
  | 'Suspended'
  | 'Awarded'
  | 'BiddingExpired'
  | 'BiddingClosed'
  | 'ClosedByMaterialEdit'
  | 'ClosedByAdmin';

export type HoldCategory = 'Operational' | 'Financial' | 'Compliance_CR';

export type BidStatus =
  | 'Pending'
  | 'Accepted'
  | 'Withdrawn'
  | 'Rejected'
  | 'NotSelected'
  | 'ExpiredOrClosed'
  | 'DisqualifiedByAdmin';

export type ReversalRequestStatus =
  | 'PendingCounterpartyResponse'
  | 'MutuallyAgreedPendingAdmin'
  | 'RejectedByCounterparty'
  | 'EscalatedToAdminOnTimeout'
  | 'DisputedToAdmin'
  | 'ApprovedCancelledBySuperAdmin'
  | 'RejectedBySuperAdmin';

export type ReversalFinancialDecisionType =
  | 'NoFinancialImpact'
  | 'FullRefundToOwner'
  | 'PartialCompensationToProvider'
  | 'PenaltyAppliedToRequester'
  | 'CommissionProtectionApplied';

export type PostReversalLoadOutcome =
  | 'CancelledPermanently'
  | 'EligibleForRepublish';

export type DisputeCategory =
  | 'AwardValidity'
  | 'ExecutionException'
  | 'DeliveryProof'
  | 'FinancialClaim';

export type DisputeStatus =
  | 'OpenPendingAdminReview'
  | 'UnderInvestigation'
  | 'RecommendedForSuperAdmin'
  | 'ResolvedWithSettlement'
  | 'RejectedClosed';

export type DisputeOutcomeType =
  | 'NoFinancialImpact'
  | 'FullRefundToOwner'
  | 'FullReleaseToProvider'
  | 'SplitSettlement';

export interface LoadHoldDto {
  holdId: string;
  loadId: string;
  publishingCycleId?: string | null;
  holdCategory: HoldCategory;
  reasonCode: string;
  reasonNotes: string;
  sourceSystem: 'Administration' | 'Finance' | 'AccountsCompliance' | 'System';
  isActive: boolean;
  placedByActorUserId: string;
  placedByActorName?: string | null;
  placedByRole: string;
  placedAtUtc: string;
  liftedByActorUserId?: string | null;
  liftedAtUtc?: string | null;
  liftNotes?: string | null;
  concurrencyVersion: number;
}

export interface LoadPublishingCycleSummaryDto {
  publishingCycleId: string;
  cycleNumber: number;
  cycleVersion: number;
  cycleStatus: CycleStatus;
  pricingMode: 'OpenBidding' | 'FixedPriceInstantBook';
  audience: string;
  distributionScope: string;
  currentDistributionPhase: string;
  originalBiddingDeadlineUtc?: string | null;
  biddingDeadlineUtc?: string | null;
  biddingExtensionCount: number;
  publishedAtUtc: string;
  closedAtUtc?: string | null;
  closeReasonCode?: string | null;
}

export interface BidRevisionSummaryDto {
  revisionId: string;
  revisionNumber: number;
  previousAmount: number;
  newAmount: number;
  changeReason?: string | null;
  revisedAtUtc: string;
}

export interface LoadBidSummaryDto {
  bidId: string;
  publishingCycleId: string;
  bidderAccountId: string;
  bidderDisplayName: string;
  bidderType: 'IndependentDriver' | 'TransportPartner';
  submittedInPhase: 'PrivateNetwork' | 'OpenMarketplace';
  bidStatus: BidStatus;
  bidVersion: number;
  offeredAmount: number;
  currencyCode: string;
  proposedVehicleSummary?: string | null;
  isEdited: boolean;
  moderationReason?: string | null;
  createdAtUtc: string;
  revisions?: BidRevisionSummaryDto[];
}

export interface LoadAttachmentModerationDto {
  attachmentId: string;
  attachmentCategory: 'CargoPhoto' | 'SupportingDocument';
  documentTypeName?: string | null;
  originalFileName: string;
  fileSizeBytes: number;
  uploadStatus: 'PendingUpload' | 'Uploaded' | 'Failed';
  scanStatus: 'Pending' | 'Clean' | 'Quarantined';
  quarantinedReason?: string | null;
  moderatedAtUtc?: string | null;
  createdAtUtc: string;
}

export interface LoadStatusHistoryItemDto {
  historyId: string;
  fromStatus?: LoadStatus | null;
  toStatus: LoadStatus;
  actorRole: string;
  reasonCode?: string | null;
  reasonNotes?: string | null;
  occurredAtUtc: string;
}

export interface LoadOperationRecordDto {
  loadId: string;
  publicLoadNumber: string;
  loadSource: 'ShipperLoad' | 'Outbound';
  ownerAccountId: string;
  ownerDisplayName: string;
  ownerRoleLabel?: string | null;
  loadStatus: LoadStatus;
  draftVersion: number;

  originLabel: string;
  destinationLabel: string;
  stopCount: number;
  cargoCategoryName: string;
  estimatedTotalWeightKg: number;
  truckSpecificationLabel?: string | null;

  isNegotiable: boolean;
  freightPriceAmount?: number | null;
  currencyCode?: string | null;
  pickupWindowStartUtc?: string | null;

  hasActiveOperationalHold: boolean;
  hasActiveFinancialHold: boolean;
  hasActiveComplianceHold: boolean;
  isCrValid?: boolean | null;
  hasCustomCatalogValues?: boolean;
  customCatalogSummary?: string | null;

  activeCycle?: LoadPublishingCycleSummaryDto | null;
  holds?: LoadHoldDto[];
  cycles?: LoadPublishingCycleSummaryDto[];
  bids?: LoadBidSummaryDto[];
  attachments?: LoadAttachmentModerationDto[];
  statusHistory?: LoadStatusHistoryItemDto[];

  createdAtUtc: string;
  updatedAtUtc: string;
  isRestrictedOrHazardous?: boolean;
  requiresSpecialPermit?: boolean;
  cargoPhotoCount?: number;
  requiresDisclosure?: boolean;
}

export interface LoadReversalRequestDto {
  reversalRequestId: string;
  awardId: string;
  loadId: string;
  publicLoadNumber: string;
  routeLabel: string;
  requestedByAccountId: string;
  requestedByActorUserId: string;
  requestedByDisplayName: string;
  requestedByRole: 'LoadOwner' | 'WinningProvider';
  counterpartyDisplayName: string;
  agreedFreightAmount: number;
  escrowTotalAmount: number;
  currencyCode: string;

  reasonCode: string;
  reasonDetails: string;
  requestStatus: ReversalRequestStatus;
  isWithinFreeReversalWindow: boolean;
  suggestedCompensationRateSnapshot: number;
  responseDeadlineUtc: string;
  counterpartyRespondedAtUtc?: string | null;
  counterpartyResponseNotes?: string | null;

  triagedByAdminUserId?: string | null;
  adminTriageNotes?: string | null;
  adminReviewedAtUtc?: string | null;
  reviewedBySuperAdminUserId?: string | null;
  adminDecisionNotes?: string | null;
  financialDecisionType?: ReversalFinancialDecisionType | null;
  compensationAmount?: number | null;
  cancellationFeeAmount?: number | null;
  postReversalLoadOutcome?: PostReversalLoadOutcome | null;
  escrowDispositionOperationId?: string | null;
  isSelfOwnedRequest?: boolean;

  requestVersion: number;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface LoadDisputeDto {
  disputeId: string;
  disputeCode: string;
  loadId: string;
  publicLoadNumber: string;
  awardId: string;
  escrowOperationId: string;
  routeLabel: string;
  disputeCategory: DisputeCategory;
  disputeStatus: DisputeStatus;

  raisedByActorUserId: string;
  raisedByDisplayName: string;
  raisedByRole: 'LoadOwner' | 'WinningProvider' | 'Admin' | 'SuperAdmin';
  againstDisplayName?: string | null;
  claimSummary: string;
  escrowTotalAmount: number;
  currencyCode: string;

  investigatedByAdminUserId?: string | null;
  adminInvestigationNotes?: string | null;
  recommendedOutcome?: DisputeOutcomeType | null;
  recommendedOwnerAmount?: number | null;
  recommendedProviderAmount?: number | null;
  recommendedAtUtc?: string | null;

  resolvedBySuperAdminUserId?: string | null;
  finalOutcome?: DisputeOutcomeType | null;
  finalOwnerRefundAmount?: number | null;
  finalProviderReleaseAmount?: number | null;
  resolutionNotes?: string | null;
  resolvedAtUtc?: string | null;
  escrowDispositionOperationId?: string | null;
  isSelfOwnedDispute?: boolean;

  concurrencyVersion: number;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface MarketplaceFieldError {
  field: string;
  messageKey: string;
}

export function formatMoney(
  amount: number,
  decimalsMap: Record<string, number>,
  currencyCode: string,
): string {
  const decimals = decimalsMap[currencyCode] ?? (currencyCode === 'YER' ? 0 : 2);
  return `${amount.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} ${currencyCode}`;
}
