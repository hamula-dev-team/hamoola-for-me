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
    DateTimeOffset CreatedAtUtc,
    bool LegalHoldActive = false,
    string? LegalHoldReason = null);

public sealed record AdminLoadStatusHistoryItemDto(
    Guid HistoryId,
    string? FromStatus,
    string ToStatus,
    string ActorRole,
    string? ReasonCode,
    string? ReasonNotes,
    DateTimeOffset OccurredAtUtc);

public sealed record AdminLoadStopDto(
    Guid LoadLocationId,
    string LocationType,
    int SequenceOrder,
    string Label,
    string? DistrictLabel,
    string? FacilityName,
    string? AddressLine,
    decimal? Latitude,
    decimal? Longitude,
    string? CoordinatePrecision,
    DateTimeOffset? WindowStartUtc,
    DateTimeOffset? WindowEndUtc);

public sealed record AdminLoadItemDto(
    Guid LoadItemId,
    int ItemOrder,
    string? CargoItemTypeName,
    string? ItemDescription,
    decimal? Quantity,
    string? PackagingUnitLabel,
    decimal? UnitWeightKg,
    decimal? TotalItemWeightKg,
    decimal? LengthCm,
    decimal? WidthCm,
    decimal? HeightCm,
    decimal? UnitVolumeCbm,
    bool IsStackable,
    bool IsRestrictedOrHazardous);

public sealed record AdminLoadHandlingDto(
    Guid RequirementId,
    string RequirementName,
    bool IsMandatory,
    string? CustomDescription);

public sealed record AdminLoadAwardSummaryDto(
    Guid AwardId,
    string AwardSource,
    string AwardStatus,
    Guid WinningProviderAccountId,
    string WinningProviderDisplayName,
    string WinningProviderType,
    decimal AgreedFreightAmount,
    decimal OwnerFeeAmount,
    decimal TotalOwnerEscrowAmount,
    decimal EstimatedProviderCommissionAmount,
    decimal EstimatedNetPayoutAmount,
    string CurrencyCode,
    Guid EscrowOperationId,
    DateTimeOffset AwardedAtUtc,
    DateTimeOffset? CompletedAtUtc);

public sealed record AdminLoadLinkedCaseSummaryDto(
    Guid CaseId,
    string? Code,
    string Status,
    string CategoryOrReason,
    DateTimeOffset UpdatedAtUtc);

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
    bool RequiresDisclosure = false,
    string? ShipperReferenceNumber = null,
    DateTimeOffset? DeliveryDeadlineUtc = null,
    decimal? EstimatedTotalVolumeCbm = null,
    decimal? EstimatedDistanceKm = null,
    string? TempControlMode = null,
    decimal? RequiredTempMinC = null,
    decimal? RequiredTempMaxC = null,
    string? HandlingInstructions = null,
    IReadOnlyList<AdminLoadStopDto>? Stops = null,
    IReadOnlyList<AdminLoadItemDto>? Items = null,
    IReadOnlyList<AdminLoadHandlingDto>? HandlingRequirements = null,
    AdminLoadAwardSummaryDto? ActiveAward = null,
    IReadOnlyList<AdminLoadLinkedCaseSummaryDto>? LinkedReversals = null,
    IReadOnlyList<AdminLoadLinkedCaseSummaryDto>? LinkedDisputes = null,
    Guid? CreationBatchId = null,
    int? BatchSequenceNumber = null,
    bool HasActivePreHold = false);
