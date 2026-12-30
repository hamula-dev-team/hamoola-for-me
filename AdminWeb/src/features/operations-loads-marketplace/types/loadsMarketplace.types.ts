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

export interface AdminMarketplaceDashboardSummaryDto {
  activePublishedLoadsCount: number;
  activePreHoldCyclesCount: number;
  activePendingBidsCount: number;
  activeEscrowFundedAwardsCount: number;
  activeHoldsCount: number;
  pendingReversalsCount: number;
  openDisputesCount: number;
  outboxPendingCount: number;
  outboxDeadLetterCount: number;
}

export interface LoadPaginationMeta {
  page: number;
  pageSize: number;
  totalCount: number;
  hasNextPage: boolean;
}

export interface PagedListResult<T> {
  items: T[];
  meta: LoadPaginationMeta;
}

export interface LoadsQueryFilters {
  status?: string;
  search?: string;
  currency?: string;
  loadSource?: string;
  pricingMode?: string;
  holdCategory?: string;
  creationBatchId?: string;
  restrictedOnly?: boolean;
  requiresPermitOnly?: boolean;
  page?: number;
  pageSize?: number;
}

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
  preHoldOperationId?: string | null;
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
  revisions?: BidRevisionSummaryDto[] | null;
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
  legalHoldActive?: boolean;
  legalHoldReason?: string | null;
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

export interface LoadStopDto {
  loadLocationId: string;
  locationType: string;
  sequenceOrder: number;
  label: string;
  districtLabel?: string | null;
  facilityName?: string | null;
  addressLine?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  coordinatePrecision?: string | null;
  windowStartUtc?: string | null;
  windowEndUtc?: string | null;
}

export interface LoadItemDto {
  loadItemId: string;
  itemOrder: number;
  cargoItemTypeName?: string | null;
  itemDescription?: string | null;
  quantity?: number | null;
  packagingUnitLabel?: string | null;
  unitWeightKg?: number | null;
  totalItemWeightKg?: number | null;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  unitVolumeCbm?: number | null;
  isStackable: boolean;
  isRestrictedOrHazardous: boolean;
}

export interface LoadHandlingDto {
  requirementId: string;
  requirementName: string;
  isMandatory: boolean;
  customDescription?: string | null;
}

export interface LoadAwardSummaryDto {
  awardId: string;
  awardSource: 'BidAcceptance' | 'InstantBook' | string;
  awardStatus: string;
  winningProviderAccountId: string;
  winningProviderDisplayName: string;
  winningProviderType: string;
  agreedFreightAmount: number;
  ownerFeeAmount: number;
  totalOwnerEscrowAmount: number;
  estimatedProviderCommissionAmount: number;
  estimatedNetPayoutAmount: number;
  currencyCode: string;
  escrowOperationId: string;
  awardedAtUtc: string;
  completedAtUtc?: string | null;
}

export interface LoadLinkedCaseSummaryDto {
  caseId: string;
  code?: string | null;
  status: string;
  categoryOrReason: string;
  updatedAtUtc: string;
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
  deliveryDeadlineUtc?: string | null;
  shipperReferenceNumber?: string | null;
  estimatedTotalVolumeCbm?: number | null;
  estimatedDistanceKm?: number | null;
  tempControlMode?: string | null;
  requiredTempMinC?: number | null;
  requiredTempMaxC?: number | null;
  handlingInstructions?: string | null;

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
  stops?: LoadStopDto[] | null;
  items?: LoadItemDto[] | null;
  handlingRequirements?: LoadHandlingDto[] | null;
  activeAward?: LoadAwardSummaryDto | null;
  linkedReversals?: LoadLinkedCaseSummaryDto[];
  linkedDisputes?: LoadLinkedCaseSummaryDto[];

  createdAtUtc: string;
  updatedAtUtc: string;
  creationBatchId?: string | null;
  batchSequenceNumber?: number | null;
  hasActivePreHold?: boolean;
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
  resolvedBySuperAdminUserId?: string | null;
  finalOutcome?: DisputeOutcomeType | null;
  finalOwnerRefundAmount?: number | null;
  finalProviderReleaseAmount?: number | null;
  resolutionNotes?: string | null;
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
  currencyCode = 'SAR',
): string {
  const code = currencyCode.trim().toUpperCase() || 'SAR';
  const decimals = decimalsMap[code] ?? (code === 'YER' ? 0 : 2);
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
  return `${formatted} ${code}`;
}

export function formatDateTimeShort(iso: string | null | undefined, _lang: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} • ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
