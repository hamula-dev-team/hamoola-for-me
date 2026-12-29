namespace Hamoola.Modules.Marketplace.Application.Features.Bidding;

public sealed record SubmitBidRequest(
    decimal OfferedAmount,
    Guid? ProposedVehicleId = null,
    Guid? ProposedTruckTypeId = null,
    Guid? ProposedBodyTypeId = null,
    Guid? ProposedTrailerTypeId = null,
    string? ProposedVehicleSummary = null,
    string? DriverNotes = null,
    string? IdempotencyKey = null,
    bool DisclosureAcknowledged = false,
    string? DisclosureSnapshotHash = null);

public sealed record ReviseBidRequest(
    int BidVersion,
    decimal OfferedAmount,
    Guid? ProposedTruckTypeId = null,
    Guid? ProposedBodyTypeId = null,
    Guid? ProposedTrailerTypeId = null,
    string? ProposedVehicleSummary = null,
    string? DriverNotes = null,
    string? ChangeReason = null);

public sealed record WithdrawBidRequest(
    int BidVersion,
    string? WithdrawalReason = null);

public sealed record BidRevisionDto(
    Guid RevisionId,
    int RevisionNumber,
    int PreviousVersion,
    int NewVersion,
    decimal PreviousAmount,
    decimal NewAmount,
    IReadOnlyList<string> ChangedFields,
    string? ChangeReason,
    DateTimeOffset RevisedAtUtc);

public sealed record BidDto(
    Guid BidId,
    Guid PublishingCycleId,
    Guid LoadId,
    Guid BidderAccountId,
    string BidderType,
    string SubmittedInPhase,
    bool IsNetworkMemberAtSubmission,
    string BidStatus,
    int BidVersion,
    decimal OfferedAmount,
    string LoadCurrency,
    Guid? ProposedVehicleId,
    Guid? ProposedTruckTypeId,
    Guid? ProposedBodyTypeId,
    Guid? ProposedTrailerTypeId,
    string? ProposedVehicleSummary,
    string? DriverNotes,
    bool IsEdited,
    DateTimeOffset? LastRevisedAtUtc,
    DateTimeOffset? WithdrawnAtUtc,
    string? WithdrawalReason,
    DateTimeOffset? DecidedAtUtc,
    string? ModerationReason,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    IReadOnlyList<BidRevisionDto> Revisions,
    string? PublicLoadNumber = null,
    string? OriginDisplayAr = null,
    string? OriginDisplayEn = null,
    string? DestinationDisplayAr = null,
    string? DestinationDisplayEn = null,
    DateTimeOffset? BiddingDeadlineUtc = null,
    string? CycleStatus = null,
    string? PricingMode = null);
