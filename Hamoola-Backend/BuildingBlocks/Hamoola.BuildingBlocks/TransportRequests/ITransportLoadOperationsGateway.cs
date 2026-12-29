using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;

namespace Hamoola.BuildingBlocks.TransportRequests;

/// <summary>
/// Cross-module gateway exposing non-draft loads and atomic status synchronization
/// from <c>TransportRequests</c> to <c>Marketplace</c> Admin Operations without direct module coupling.
/// </summary>
public interface ITransportLoadOperationsGateway
{
    Task<IReadOnlyList<AdminLoadOperationSourceDto>> ListOperationalLoadsAsync(
        CancellationToken ct = default);

    Task<(IReadOnlyList<AdminLoadOperationSourceDto> Items, PaginationMeta Meta)> ListOperationalLoadsPagedAsync(
        string? status,
        string? search,
        string? currency,
        int? page,
        int? pageSize,
        CancellationToken ct = default) =>
        ListOperationalLoadsAsync(ct).ContinueWith(
            t =>
            {
                var (p, ps) = PaginationMeta.Normalize(page, pageSize);
                var all = t.Result;
                var slice = all.Skip((p - 1) * ps).Take(ps).ToList();
                return ((IReadOnlyList<AdminLoadOperationSourceDto>)slice, new PaginationMeta(p, ps, all.Count, p * ps < all.Count));
            },
            ct,
            TaskContinuationOptions.OnlyOnRanToCompletion,
            TaskScheduler.Default);

    Task<AdminLoadOperationSourceDto?> GetOperationalLoadByIdAsync(
        Guid loadId,
        CancellationToken ct = default);

    Task<Result<AdminLoadStatusSyncResult>> SyncLoadStatusAsync(
        AdminLoadStatusSyncCommand command,
        CancellationToken ct = default);

    Task<Result> QuarantineAttachmentAsync(
        Guid loadId,
        Guid attachmentId,
        Guid adminUserId,
        string actorRole,
        string reason,
        CancellationToken ct = default);
}

public sealed record AdminLoadOperationSourceDto(
    Guid LoadId,
    string PublicLoadNumber,
    string LoadSource,
    Guid OwnerAccountId,
    string LoadStatus,
    int DraftVersion,
    Guid? OriginRegionId,
    Guid? OriginCityId,
    Guid? OriginLogisticsHubId,
    string? OriginCustomCityName,
    Guid? DestinationRegionId,
    Guid? DestinationCityId,
    Guid? DestinationLogisticsHubId,
    string? DestinationCustomCityName,
    int StopCount,
    Guid? PrimaryCargoCategoryId,
    string? CustomCargoCategoryName,
    decimal EstimatedTotalWeightKg,
    Guid? TruckTypeId,
    Guid? BodyTypeId,
    Guid? TrailerTypeId,
    string? CustomTruckSpecification,
    bool IsNegotiable,
    decimal? FreightPriceAmount,
    string? LoadCurrency,
    DateTimeOffset? PickupWindowStartUtc,
    bool HasCustomCatalogValues,
    string? CustomCatalogSummary,
    IReadOnlyList<AdminLoadAttachmentSourceDto> Attachments,
    IReadOnlyList<AdminLoadStatusHistorySourceDto> StatusHistory,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    bool RequiresSpecialPermit = false,
    int CargoPhotoCount = 0,
    bool HasRestrictedOrHazardousItem = false);

public sealed record AdminLoadAttachmentSourceDto(
    Guid AttachmentId,
    string AttachmentCategory,
    Guid? DocumentTypeId,
    string? CustomDocumentTypeName,
    string OriginalFileName,
    long FileSizeBytes,
    string UploadStatus,
    string ScanStatus,
    DateTimeOffset CreatedAtUtc,
    string? QuarantinedReason = null,
    DateTimeOffset? ModeratedAtUtc = null);

public sealed record AdminLoadStatusHistorySourceDto(
    Guid HistoryId,
    string? FromStatus,
    string ToStatus,
    string ActorRole,
    string? ReasonCode,
    string? ReasonNotes,
    DateTimeOffset OccurredAtUtc);

public sealed record AdminLoadStatusSyncCommand(
    Guid LoadId,
    string TargetLoadStatus,
    int? ExpectedDraftVersion,
    Guid? ActorUserId,
    string ActorRole,
    string ReasonCode,
    string? ReasonNotes,
    bool AllowSameStatusHistoryEntry = false);

public sealed record AdminLoadStatusSyncResult(
    Guid LoadId,
    string PreviousStatus,
    string CurrentStatus,
    int DraftVersion);
