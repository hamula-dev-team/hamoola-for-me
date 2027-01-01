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

    Task<(IReadOnlyList<AdminLoadOperationSourceDto> Items, PaginationMeta Meta)> ListOperationalLoadsFilteredPagedAsync(
        AdminOperationalLoadsFilter filter,
        CancellationToken ct = default) =>
        ListOperationalLoadsPagedAsync(
            filter.Status,
            filter.Search,
            filter.Currency,
            filter.Page,
            filter.PageSize,
            ct);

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

    /// <summary>Applies or releases Legal Hold on all active attachments of a load (DEC-PROD-014).</summary>
    Task<Result<int>> SetLoadAttachmentsLegalHoldAsync(
        Guid loadId,
        bool isLocked,
        Guid? disputeId,
        Guid actorUserId,
        string? reason,
        CancellationToken ct = default) =>
        Task.FromResult(Result<int>.Success(0));

    /// <summary>
    /// Verifies server-side dispatch document readiness against the load's immutable publish snapshot
    /// (or safe legacy advisory mode when no snapshot exists yet). Used by Execution before InTransit (1C.1).
    /// </summary>
    Task<Result<DispatchDocumentsReadinessDto>> VerifyDispatchDocumentsReadinessAsync(
        Guid loadId,
        CancellationToken ct = default) =>
        Task.FromResult(Result<DispatchDocumentsReadinessDto>.Success(
            new DispatchDocumentsReadinessDto(
                LoadId: loadId,
                IsReadyForDispatch: true,
                EvaluationSource: "GatewayDefault",
                SnapshotCycleNumber: null,
                LoadStatus: string.Empty,
                Items: [])));
}

public sealed record DispatchDocumentRequirementItemDto(
    Guid DocumentTypeId,
    string DocumentTypeCode,
    string DocumentTypeNameAr,
    string DocumentTypeNameEn,
    string RequirementStage,
    string TriggerKind,
    string? NotesAr,
    string? NotesEn,
    string Status,
    string ResponsibleParty,
    bool VisibleToIndividualShipper,
    Guid? AttachmentId,
    string? OriginalFileName,
    string? CustomDocumentTypeName,
    string? ScanStatus,
    bool LegalHoldActive,
    string? QuarantinedReason);

public sealed record DispatchDocumentsReadinessDto(
    Guid LoadId,
    bool IsReadyForDispatch,
    string EvaluationSource,
    int? SnapshotCycleNumber,
    string LoadStatus,
    IReadOnlyList<DispatchDocumentRequirementItemDto> Items)
{
    public IReadOnlyList<DispatchDocumentRequirementItemDto> MissingMandatoryBeforeDispatch =>
        Items.Where(i => i.RequirementStage == "RequiredBeforeDispatch" && i.Status != "Satisfied").ToList();
}

public sealed record AdminOperationalLoadsFilter(
    string? Status = null,
    string? Search = null,
    string? Currency = null,
    string? LoadSource = null,
    string? PricingMode = null,
    bool? RestrictedOnly = null,
    bool? RequiresPermitOnly = null,
    IReadOnlyCollection<Guid>? IncludeLoadIds = null,
    int? Page = 1,
    int? PageSize = 20,
    Guid? CreationBatchId = null);

public sealed record AdminLoadStopSourceDto(
    Guid LoadLocationId,
    string LocationType,
    int SequenceOrder,
    Guid? RegionId,
    Guid? CityId,
    Guid? DistrictId,
    Guid? LogisticsHubId,
    string? CustomCityName,
    string? CustomDistrictName,
    string? FacilityName,
    string? AddressLine,
    decimal? Latitude,
    decimal? Longitude,
    string? CoordinatePrecision,
    DateTimeOffset? WindowStartUtc,
    DateTimeOffset? WindowEndUtc,
    string? LocationLandmarkNotes = null,
    string? ContactName = null,
    string? ContactPhone = null);

public sealed record AdminLoadItemSourceDto(
    Guid LoadItemId,
    int ItemOrder,
    Guid? CargoItemTypeId,
    string? ItemDescription,
    decimal? Quantity,
    Guid? PackagingUnitId,
    string? CustomPackagingUnitName,
    decimal? UnitWeightKg,
    decimal? TotalItemWeightKg,
    decimal? LengthCm,
    decimal? WidthCm,
    decimal? HeightCm,
    decimal? UnitVolumeCbm,
    bool IsStackable,
    bool IsRestrictedOrHazardous = false);

public sealed record AdminLoadHandlingSourceDto(
    Guid RequirementId,
    bool IsMandatory,
    string? CustomDescription);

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
    bool HasRestrictedOrHazardousItem = false,
    string? ShipperReferenceNumber = null,
    DateTimeOffset? DeliveryDeadlineUtc = null,
    decimal? EstimatedTotalVolumeCbm = null,
    decimal? EstimatedDistanceKm = null,
    string? TempControlMode = null,
    decimal? RequiredTempMinC = null,
    decimal? RequiredTempMaxC = null,
    string? HandlingInstructions = null,
    IReadOnlyList<AdminLoadStopSourceDto>? Stops = null,
    IReadOnlyList<AdminLoadItemSourceDto>? Items = null,
    IReadOnlyList<AdminLoadHandlingSourceDto>? HandlingRequirements = null,
    Guid? CreationBatchId = null,
    int? BatchSequenceNumber = null);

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
    DateTimeOffset? ModeratedAtUtc = null,
    bool LegalHoldActive = false,
    string? LegalHoldReason = null);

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
    bool AllowSameStatusHistoryEntry = false,
    bool EnforceDispatchDocumentsReady = false);

public sealed record AdminLoadStatusSyncResult(
    Guid LoadId,
    string PreviousStatus,
    string CurrentStatus,
    int DraftVersion);
