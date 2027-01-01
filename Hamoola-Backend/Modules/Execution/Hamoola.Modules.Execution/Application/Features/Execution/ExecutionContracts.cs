using Hamoola.Modules.Execution.Application.Features.Ratings;
using Hamoola.Modules.Execution.Domain.Assignments;
using Hamoola.Modules.Execution.Domain.Delivery;

namespace Hamoola.Modules.Execution.Application.Features.Execution;

public sealed record ExecutionTimelineEventDto(
    Guid EventId,
    string EventType,
    string? FromStatus,
    string? ToStatus,
    string ActorRole,
    string? EventCode,
    string? EventNotes,
    decimal? Latitude,
    decimal? Longitude,
    DateTimeOffset OccurredAtUtc);

public sealed record DeliveryEvidenceFileDto(
    Guid FileId,
    string FileName,
    string MimeType,
    long FileSizeBytes,
    DateTimeOffset UploadedAtUtc,
    bool LegalHoldActive);

public sealed record DeliveryProofSummaryDto(
    Guid DeliveryProofId,
    string ProofStatus,
    bool HasOtpIssued,
    DateTimeOffset? OtpExpiresAtUtc,
    int OtpAttemptCount,
    int OtpMaxAttempts,
    bool IsOtpLocked,
    bool IsOtpVerified,
    DateTimeOffset? OtpVerifiedAtUtc,
    // Populated EXCLUSIVELY for the Load Owner (Shipper) while active & unverified.
    string? OwnerDeliveryOtpCode,
    string? ReceiverName,
    string? ReceiverPhone,
    string? DeliveryNotes,
    IReadOnlyList<DeliveryEvidenceFileDto> EvidenceFiles,
    DateTimeOffset? SubmittedAtUtc,
    DateTimeOffset? ShipperConfirmationDeadlineUtc,
    DateTimeOffset? ConfirmedAtUtc,
    string? ConfirmedByRole,
    string? AdminOverrideReason,
    Guid? EscrowReleaseCommitId,
    DateTimeOffset? EscrowReleasedAtUtc,
    decimal? ReleasedNetPayoutAmount,
    decimal? ReleasedPlatformFeeAmount,
    string? ReleasedCurrencyCode);

public sealed record CarrierReliabilityDto(
    Guid ProviderAccountId,
    int ResolvedTripsCount,
    int CompletedTripsCount,
    int ProviderFaultCancellationsCount,
    int CleanEpodTripsCount,
    int ProviderFaultClaimsCount,
    int MinimumTripsRequired,
    bool IsSampleSufficient,
    decimal? CompletionRatePercent,
    decimal? CleanEpodRatePercent,
    string ReliabilityTier = "NewVerified",
    int PublishedRatingsCount = 0,
    int MinimumRatingsRequired = 3,
    bool IsRatingSampleSufficient = false,
    decimal? AverageRating = null);

public sealed record PostClosureClaimDto(
    Guid ClaimId,
    string ClaimCode,
    Guid AssignmentId,
    Guid LoadId,
    Guid AwardId,
    string PublicLoadNumber,
    Guid FiledByAccountId,
    string FiledByRole,
    Guid AgainstAccountId,
    string? FiledByDisplayName,
    string? AgainstDisplayName,
    string ClaimCategory,
    string ClaimSummary,
    decimal? ClaimedAmount,
    string CurrencyCode,
    IReadOnlyList<DeliveryEvidenceFileDto> EvidenceFiles,
    string ClaimStatus,
    bool LegalHoldApplied,
    string? InvestigationNotes,
    DateTimeOffset? InvestigatedAtUtc,
    string? LiableParty,
    decimal? ApprovedCompensationAmount,
    string? SettlementChannel,
    Guid? SecurityDepositCaseId,
    string? DecisionNotes,
    DateTimeOffset? DecidedAtUtc,
    int ConcurrencyVersion,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc);

public sealed record TripAssignmentSummaryDto(
    Guid AssignmentId,
    Guid LoadId,
    Guid AwardId,
    string PublicLoadNumber,
    Guid OwnerAccountId,
    string OwnerDisplayName,
    Guid ProviderAccountId,
    string ProviderDisplayName,
    string ProviderType,
    string ExecutionStatus,
    string? AssignedDriverName,
    string? AssignedDriverPhone,
    string? AssignedVehiclePlate,
    bool HasActiveException,
    string? LatestExceptionCode,
    string? LatestExceptionSummary,
    DateTimeOffset? LatestExceptionAtUtc,
    string ProofStatus,
    bool HasOpenDispute,
    bool HasActiveReversal,
    decimal AgreedFreightAmount,
    decimal EstimatedNetPayoutAmount,
    string CurrencyCode,
    DateTimeOffset? PickupWindowStartUtc,
    DateTimeOffset? DeliveryDeadlineUtc,
    DateTimeOffset? CompletedAtUtc,
    int ConcurrencyVersion,
    DateTimeOffset UpdatedAtUtc,
    string? OriginDisplayAr = null,
    string? OriginDisplayEn = null,
    string? DestinationDisplayAr = null,
    string? DestinationDisplayEn = null,
    string? CargoCategoryAr = null,
    string? CargoCategoryEn = null,
    decimal? EstimatedTotalWeightKg = null,
    string? TruckSpecAr = null,
    string? TruckSpecEn = null);

public sealed record TripExecutionDetailDto(
    Guid AssignmentId,
    Guid LoadId,
    Guid AwardId,
    Guid EscrowOperationId,
    string PublicLoadNumber,
    Guid OwnerAccountId,
    string OwnerDisplayName,
    Guid ProviderAccountId,
    string ProviderDisplayName,
    string ProviderType,
    string ExecutionStatus,
    string? NextAllowedMilestone,
    Guid? AssignedDriverId,
    string? AssignedDriverName,
    string? AssignedDriverPhone,
    Guid? AssignedVehicleId,
    string? AssignedVehiclePlate,
    Guid? AssignedTruckTypeId,
    string? AssignmentNotes,
    ReadinessChecklistSnapshot? ReadinessChecklist,
    DateTimeOffset? ReadinessConfirmedAtUtc,
    int ReassignmentCount,
    bool HasActiveException,
    string? LatestExceptionCode,
    string? LatestExceptionSummary,
    DateTimeOffset? LatestExceptionAtUtc,
    bool HasOpenDispute,
    bool HasActiveReversal,
    decimal AgreedFreightAmount,
    decimal OwnerFeeAmount,
    decimal ProviderCommissionAmount,
    decimal EstimatedNetPayoutAmount,
    string CurrencyCode,
    DateTimeOffset? PickupWindowStartUtc,
    DateTimeOffset? DeliveryDeadlineUtc,
    DateTimeOffset? AssignedAtUtc,
    DateTimeOffset? EnRouteAtUtc,
    DateTimeOffset? ArrivedPickupAtUtc,
    DateTimeOffset? LoadingStartedAtUtc,
    DateTimeOffset? DepartedPickupAtUtc,
    DateTimeOffset? ArrivedDropoffAtUtc,
    DateTimeOffset? DeliveredAtUtc,
    DateTimeOffset? CompletedAtUtc,
    DateTimeOffset? PostClosureClaimDeadlineUtc,
    bool CanFilePostClosureClaim,
    int ConcurrencyVersion,
    DeliveryProofSummaryDto DeliveryProof,
    CarrierReliabilityDto CarrierReliability,
    IReadOnlyList<ExecutionTimelineEventDto> Timeline,
    IReadOnlyList<PostClosureClaimDto> PostClosureClaims,
    bool CanSubmitRating = false,
    TripRatingDto? ExistingRating = null,
    string? OriginDisplayAr = null,
    string? OriginDisplayEn = null,
    string? DestinationDisplayAr = null,
    string? DestinationDisplayEn = null,
    string? CargoCategoryAr = null,
    string? CargoCategoryEn = null,
    decimal? EstimatedTotalWeightKg = null,
    string? TruckSpecAr = null,
    string? TruckSpecEn = null,
    Hamoola.BuildingBlocks.TransportRequests.DispatchDocumentsReadinessDto? DispatchDocuments = null);

public sealed record AssignDriverVehicleRequest(
    Guid? DriverId,
    string DriverName,
    string DriverPhone,
    Guid? VehicleId,
    string VehiclePlate,
    Guid? TruckTypeId,
    string? Notes,
    bool VehicleRoadworthyConfirmed,
    bool CargoSpecMatchedConfirmed,
    bool PickupContactVerified,
    bool RouteDocumentsReady,
    bool DriverFitForDutyConfirmed,
    int? ExpectedVersion = null);

public sealed record AdvanceMilestoneRequest(
    string TargetStatus,
    string? Notes = null,
    decimal? Latitude = null,
    decimal? Longitude = null,
    int? ExpectedVersion = null);

public sealed record ReportExecutionExceptionRequest(
    string ExceptionCode,
    string Summary,
    decimal? Latitude = null,
    decimal? Longitude = null);

public sealed record ResolveExecutionExceptionRequest(
    string ResolutionNotes);

public sealed record SubmitDeliveryProofRequest(
    string? OtpCode,
    bool SubmitWithoutOtpFallback,
    string? ReceiverName,
    string? ReceiverPhone,
    string? DeliveryNotes,
    string? IdempotencyKey = null);

public sealed record ConfirmShipperDeliveryRequest(
    string? ConfirmationNotes = null,
    string? IdempotencyKey = null);

public sealed record AdminDeliveryOverrideRequest(
    string OverrideReason,
    string? IdempotencyKey = null);

public sealed record FilePostClosureClaimRequest(
    string ClaimCategory,
    string ClaimSummary,
    decimal? ClaimedAmount = null);

public sealed record InvestigatePostClosureClaimRequest(
    string InvestigationNotes,
    string? PreliminaryLiableParty = null);

public sealed record DecidePostClosureClaimRequest(
    string OutcomeStatus,
    string LiableParty,
    decimal? ApprovedCompensationAmount,
    string SettlementChannel,
    Guid? SecurityDepositCaseId,
    string DecisionNotes);

public sealed record CurrencySettlementVolumeDto(
    string CurrencyCode,
    int CompletedTripsCount,
    decimal TotalAgreedFreightAmount,
    decimal TotalNetPayoutAmount);

public sealed record AdminExecutiveExecutionSummaryDto(
    int ActiveTripsCount,
    int PendingAssignmentCount,
    int InTransitCount,
    int ActiveExceptionsCount,
    int OpenPostClosureClaimsCount,
    int HeldRatingsCount,
    int CompletedTripsCount,
    int CleanEpodTripsCount,
    decimal? CleanEpodRatePercent,
    IReadOnlyList<CurrencySettlementVolumeDto> SettledByCurrency);
