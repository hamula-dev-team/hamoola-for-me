namespace Hamoola.Modules.Marketplace.Application.Features.Operations;

public sealed record PlaceLoadHoldRequest(
    int ConcurrencyVersion,
    string HoldCategory,
    string ReasonCode,
    string ReasonNotes);

public sealed record LiftLoadHoldRequest(
    int ConcurrencyVersion,
    string LiftNotes);

public sealed record CloseCycleByAdminRequest(
    int ConcurrencyVersion,
    string ReasonCode,
    string Notes);

public sealed record DisqualifyBidRequest(
    int ConcurrencyVersion,
    string Reason);

public sealed record QuarantineAttachmentRequest(
    string Reason);

public sealed record AdminLoadReversalRequestDto(
    Guid ReversalRequestId);

public sealed record AdminLoadDisputeDto(
    Guid DisputeId);

public sealed record AdminBidRevisionSummaryDto(
    Guid RevisionId,
    int RevisionNumber,
    decimal PreviousAmount,
    decimal NewAmount,
    string? ChangeReason,
    DateTimeOffset RevisedAtUtc);

public sealed record AdminLoadBidSummaryDto(
    Guid BidId,
    Guid PublishingCycleId,
    Guid BidderAccountId,
    string BidderDisplayName,
    string BidderType,
    string SubmittedInPhase,
    string BidStatus,
    int BidVersion,
    decimal OfferedAmount,
    string CurrencyCode,
    string? ProposedVehicleSummary,
    bool IsEdited,
    string? ModerationReason,
    DateTimeOffset CreatedAtUtc,
    IReadOnlyList<AdminBidRevisionSummaryDto>? Revisions);

public sealed record AdminLoadHoldDto(
    Guid HoldId,
    Guid LoadId,
    Guid? PublishingCycleId,
    string HoldCategory,
    string ReasonCode,
    string ReasonNotes,
    string SourceSystem,
    bool IsActive,
    Guid PlacedByActorUserId,
    string? PlacedByActorName,
    string PlacedByRole,
    DateTimeOffset PlacedAtUtc,
    Guid? LiftedByActorUserId,
    DateTimeOffset? LiftedAtUtc,
    string? LiftNotes,
    int ConcurrencyVersion);

public sealed record AdminLoadPublishingCycleSummaryDto(
    Guid PublishingCycleId,
    int CycleNumber,
    int CycleVersion,
    string CycleStatus,
    string PricingMode,
    string Audience,
    string DistributionScope,
    string CurrentDistributionPhase,
    DateTimeOffset? OriginalBiddingDeadlineUtc,
    DateTimeOffset? BiddingDeadlineUtc,
    int BiddingExtensionCount,
    DateTimeOffset PublishedAtUtc,
    DateTimeOffset? ClosedAtUtc,
    string? CloseReasonCode);

public sealed record AdminLoadAttachmentModerationDto(
    Guid AttachmentId,
    string AttachmentCategory,
    string? DocumentTypeName,
    string OriginalFileName,
    long FileSizeBytes,
    string UploadStatus,
    string ScanStatus,
    string? QuarantinedReason,
    DateTimeOffset? ModeratedAtUtc,
    DateTimeOffset CreatedAtUtc);

public sealed record AdminLoadStatusHistoryItemDto(
    Guid HistoryId,
    string? FromStatus,
    string ToStatus,
    string ActorRole,
    string? ReasonCode,
    string? ReasonNotes,
    DateTimeOffset OccurredAtUtc);

public sealed record AdminLoadOperationRecordDto(
    Guid LoadId,
    string PublicLoadNumber,
    string LoadSource,
    Guid OwnerAccountId,
    string OwnerDisplayName,
    string? OwnerRoleLabel,
    string LoadStatus,
    int DraftVersion,
    string OriginLabel,
    string DestinationLabel,
    int StopCount,
    string CargoCategoryName,
    decimal EstimatedTotalWeightKg,
    string? TruckSpecificationLabel,
    bool IsNegotiable,
    decimal? FreightPriceAmount,
    string? CurrencyCode,
    DateTimeOffset? PickupWindowStartUtc,
    bool HasActiveOperationalHold,
    bool HasActiveFinancialHold,
    bool HasActiveComplianceHold,
    bool? IsCrValid,
    bool HasCustomCatalogValues,
    string? CustomCatalogSummary,
    AdminLoadPublishingCycleSummaryDto? ActiveCycle,
    IReadOnlyList<AdminLoadHoldDto> Holds,
    IReadOnlyList<AdminLoadPublishingCycleSummaryDto> Cycles,
    IReadOnlyList<AdminLoadBidSummaryDto> Bids,
    IReadOnlyList<AdminLoadAttachmentModerationDto> Attachments,
    IReadOnlyList<AdminLoadStatusHistoryItemDto> StatusHistory,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    bool IsRestrictedOrHazardous = false,
    bool RequiresSpecialPermit = false,
    int CargoPhotoCount = 0,
    bool RequiresDisclosure = false);
