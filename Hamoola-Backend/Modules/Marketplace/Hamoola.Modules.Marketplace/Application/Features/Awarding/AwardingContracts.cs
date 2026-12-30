namespace Hamoola.Modules.Marketplace.Application.Features.Awarding;

public sealed record AcceptBidRequest(
    int ExpectedCycleVersion,
    int ExpectedBidVersion,
    string? IdempotencyKey);

public sealed record RejectBidRequest(
    int ExpectedBidVersion,
    string? RejectionReason = null);

public sealed record InstantBookRequest(
    int ExpectedCycleVersion,
    Guid? VehicleId,
    string? IdempotencyKey,
    bool DisclosureAcknowledged = false,
    string? DisclosureSnapshotHash = null);

public sealed record LoadAwardDto(
    Guid AwardId,
    Guid LoadId,
    Guid PublishingCycleId,
    string AwardSource,
    Guid? WinningBidId,
    Guid OwnerAccountId,
    Guid WinningProviderAccountId,
    string WinningProviderType,
    Guid? WinningVehicleId,
    string AwardStatus,
    decimal AgreedFreightAmount,
    string LoadCurrency,
    decimal OwnerFeeAmount,
    decimal TotalOwnerEscrowAmount,
    decimal EstimatedProviderCommissionAmount,
    decimal EstimatedNetPayoutAmount,
    Guid EscrowOperationId,
    DateTimeOffset EscrowFundedAtUtc,
    DateTimeOffset AwardedAtUtc,
    DateTimeOffset? ExpiredOrCancelledAtUtc,
    string? CancellationReason,
    Guid? ReversalRequestId,
    DateTimeOffset? CompletedAtUtc,
    int AwardVersion,
    string? PublicLoadNumber = null,
    string? OriginDisplayAr = null,
    string? OriginDisplayEn = null,
    string? DestinationDisplayAr = null,
    string? DestinationDisplayEn = null,
    string? CargoCategoryAr = null,
    string? CargoCategoryEn = null,
    decimal? EstimatedTotalWeightKg = null,
    DateTimeOffset? PickupWindowStartUtc = null,
    string? WinningProviderDisplayName = null,
    string? OwnerDisplayName = null,
    Guid? ActiveReversalRequestId = null,
    string? ActiveReversalStatus = null,
    string? ActiveReversalRequestedByRole = null,
    string? ActiveReversalReasonCode = null,
    string? ActiveReversalReasonDetails = null,
    int? ActiveReversalVersion = null,
    DateTimeOffset? ActiveReversalResponseDeadlineUtc = null,
    Guid? ActiveDisputeId = null,
    string? ActiveDisputeCode = null,
    string? ActiveDisputeStatus = null);

public sealed record SubmitReversalRequest(
    string ReasonCode,
    string ReasonDetails);

public sealed record RespondReversalRequest(
    int ExpectedVersion,
    bool Approve,
    string? Notes);

public sealed record AdminTriageReversalRequest(
    int ExpectedVersion,
    string Notes);

public sealed record SuperAdminDecideReversalRequest(
    int ExpectedVersion,
    bool ApproveCancellation,
    string DecisionNotes,
    string? FinancialDecisionType,
    decimal? CompensationAmount,
    decimal? CancellationFeeAmount,
    string? PostReversalLoadOutcome);

public sealed record LoadReversalRequestDto(
    Guid ReversalRequestId,
    Guid AwardId,
    Guid LoadId,
    Guid RequestedByAccountId,
    string RequestedByRole,
    Guid CounterpartyAccountId,
    string ReasonCode,
    string ReasonDetails,
    string RequestStatus,
    DateTimeOffset ResponseDeadlineUtc,
    DateTimeOffset? CounterpartyRespondedAtUtc,
    string? CounterpartyResponseNotes,
    Guid? TriagedByAdminUserId,
    string? AdminTriageNotes,
    Guid? ReviewedBySuperAdminUserId,
    string? AdminDecisionNotes,
    string? FinancialDecisionType,
    decimal? CompensationAmount,
    decimal? CancellationFeeAmount,
    string? DecisionCurrency,
    string? PostReversalLoadOutcome,
    Guid? EscrowDispositionOperationId,
    int RequestVersion,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    string? PublicLoadNumber = null,
    string? RouteLabel = null,
    decimal AgreedFreightAmount = 0m,
    decimal EscrowTotalAmount = 0m,
    string? CurrencyCode = null,
    string? RequestedByDisplayName = null,
    string? CounterpartyDisplayName = null,
    bool IsWithinFreeReversalWindow = false,
    decimal SuggestedCompensationRateSnapshot = 0m,
    bool IsSelfOwnedRequest = false);

public sealed record OpenDisputeRequest(
    Guid AwardId,
    string DisputeCategory,
    string ClaimSummary,
    string? EvidenceSnapshotJson);

public sealed record AdminRecommendDisputeRequest(
    int ExpectedVersion,
    string InvestigationNotes,
    string RecommendedOutcome,
    decimal? RecommendedOwnerAmount,
    decimal? RecommendedProviderAmount);

public sealed record SuperAdminResolveDisputeRequest(
    int ExpectedVersion,
    bool RejectDispute,
    string FinalOutcome,
    decimal? FinalOwnerRefundAmount,
    decimal? FinalProviderReleaseAmount,
    string ResolutionNotes);

public sealed record LoadDisputeDto(
    Guid DisputeId,
    string DisputeCode,
    Guid LoadId,
    Guid AwardId,
    Guid EscrowOperationId,
    string DisputeCategory,
    string DisputeStatus,
    Guid RaisedByAccountId,
    string RaisedByRole,
    string ClaimSummary,
    Guid? InvestigatedByAdminUserId,
    string? AdminInvestigationNotes,
    string? RecommendedOutcome,
    decimal? RecommendedOwnerAmount,
    decimal? RecommendedProviderAmount,
    Guid? ResolvedBySuperAdminUserId,
    string? FinalOutcome,
    decimal? FinalOwnerRefundAmount,
    decimal? FinalProviderReleaseAmount,
    string ResolutionCurrency,
    string? ResolutionNotes,
    Guid? EscrowDispositionOperationId,
    int ConcurrencyVersion,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    string? PublicLoadNumber = null,
    string? RouteLabel = null,
    decimal EscrowTotalAmount = 0m,
    string? RaisedByDisplayName = null,
    string? AgainstDisplayName = null,
    bool IsSelfOwnedDispute = false);

public sealed record OperationalStopLocationDto(
    string LocationType,
    int SequenceOrder,
    string? FacilityName,
    string? AddressLine,
    string? LocationLandmarkNotes,
    decimal? Latitude,
    decimal? Longitude,
    string? CoordinatePrecision,
    string? ContactName,
    string? ContactPhone,
    DateTimeOffset? WindowStartUtc,
    DateTimeOffset? WindowEndUtc);

public sealed record OperationalLocationRevealDto(
    Guid AwardId,
    Guid LoadId,
    string AwardStatus,
    DateTimeOffset RevealedAtUtc,
    IReadOnlyList<OperationalStopLocationDto> Stops);
