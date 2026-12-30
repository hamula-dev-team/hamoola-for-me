using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Verification.Application.Abstractions;
using Hamoola.Modules.Verification.Domain;

namespace Hamoola.Modules.Verification.Application.Features.AdminQueue;

public sealed class GetAdminVerificationQueueSummaryHandler(
    IVerificationQueueRepository repository,
    ISystemSettingsReader settingsReader,
    IStaffSummaryReader staffSummaryReader)
{
    public async Task<Result<AdminVerificationQueueSummaryDto>> HandleAsync(
        Guid callerStaffId,
        bool canManageQueue,
        CancellationToken cancellationToken)
    {
        if (callerStaffId == Guid.Empty)
        {
            return Result.Failure<AdminVerificationQueueSummaryDto>(DomainError.Unauthorized("Common.Auth.Unauthorized"));
        }

        var superAdminStaffIds = await staffSummaryReader.GetSuperAdminStaffIdsAsync(cancellationToken);
        var (availableCount, myActiveCount, teamActiveCount, rejectedCount) =
            await repository.GetAdminQueueCountsAsync(
                callerStaffId,
                applyCooldownFilter: !canManageQueue,
                superAdminStaffIds,
                cancellationToken);
        var (timeoutMinutes, maxActive) = await QueuePolicyDefaults.ReadAsync(settingsReader, cancellationToken);
        var cooldownMinutes = await QueuePolicyDefaults.ReadCooldownMinutesAsync(settingsReader, cancellationToken);
        var visualPolicy = await QueuePolicyDefaults.ReadVisualPolicyAsync(settingsReader, cancellationToken);
        var pendingNotices = await repository.ListPendingStaffNoticesAsync(callerStaffId, cancellationToken);

        return Result.Success(new AdminVerificationQueueSummaryDto(
            availableCount,
            myActiveCount,
            canManageQueue ? teamActiveCount : null,
            timeoutMinutes,
            maxActive,
            cooldownMinutes,
            pendingNotices,
            rejectedCount,
            visualPolicy));
    }
}

public sealed record PagedAdminVerificationRequestsDto(
    IReadOnlyList<AdminVerificationRequestDto> Items,
    PaginationMeta Pagination);

public sealed class ListAdminVerificationRequestsHandler(
    IVerificationQueueRepository repository,
    IIdentityReader identityReader,
    IStaffSummaryReader staffSummaryReader,
    TimeProvider timeProvider)
{
    public async Task<Result<PagedAdminVerificationRequestsDto>> HandleAsync(
        string? status,
        string? requestType,
        string? scope,
        string? pathway,
        Guid callerStaffId,
        bool canManageQueue,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        if (callerStaffId == Guid.Empty)
        {
            return Result.Failure<PagedAdminVerificationRequestsDto>(DomainError.Unauthorized("Common.Auth.Unauthorized"));
        }

        var normalizedStatus = string.IsNullOrWhiteSpace(status) ? null : status.Trim().ToUpperInvariant();
        var normalizedType = string.IsNullOrWhiteSpace(requestType) ? null : requestType.Trim().ToUpperInvariant();
        var normalizedScope = string.IsNullOrWhiteSpace(scope) ? null : scope.Trim().ToUpperInvariant();
        var normalizedPathway = string.IsNullOrWhiteSpace(pathway) ? null : pathway.Trim().ToUpperInvariant();

        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 1, 200);

        var superAdminStaffIds = await staffSummaryReader.GetSuperAdminStaffIdsAsync(cancellationToken);
        var (records, totalCount) = await repository.ListAdminVerificationRequestsAsync(
            normalizedStatus,
            normalizedType,
            normalizedScope,
            normalizedPathway,
            callerStaffId,
            canManageQueue,
            superAdminStaffIds,
            safePage,
            safePageSize,
            cancellationToken);

        var items = await AdminVerificationDtoMapper.MapListAsync(
            records,
            identityReader,
            staffSummaryReader,
            callerStaffId,
            canManageQueue,
            timeProvider.GetUtcNow(),
            cancellationToken);

        var hasNextPage = safePage * safePageSize < totalCount;
        return Result.Success(new PagedAdminVerificationRequestsDto(
            items,
            new PaginationMeta(safePage, safePageSize, totalCount, hasNextPage)));
    }
}

public sealed class GetAdminVerificationRequestDetailHandler(
    IVerificationQueueRepository repository,
    IIdentityReader identityReader,
    IStaffSummaryReader staffSummaryReader,
    TimeProvider timeProvider)
{
    public async Task<Result<AdminVerificationRequestDto>> HandleAsync(
        Guid requestId,
        Guid callerStaffId,
        bool canManageQueue,
        CancellationToken cancellationToken)
    {
        if (callerStaffId == Guid.Empty)
        {
            return Result.Failure<AdminVerificationRequestDto>(DomainError.Unauthorized("Common.Auth.Unauthorized"));
        }

        if (requestId == Guid.Empty)
        {
            return Result.Failure<AdminVerificationRequestDto>(DomainError.NotFound(VerificationErrors.AdminQueueNotFound));
        }

        var rec = await repository.GetAdminVerificationRequestByIdAsync(requestId, cancellationToken);
        if (rec is null)
        {
            return Result.Failure<AdminVerificationRequestDto>(DomainError.NotFound(VerificationErrors.AdminQueueNotFound));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var isActiveLease = string.Equals(rec.Status, "SUBMITTED", StringComparison.OrdinalIgnoreCase)
            && rec.AssignedStaffId.HasValue
            && rec.AssignmentExpiresAt.HasValue
            && rec.AssignmentExpiresAt.Value > nowUtc;

        if (isActiveLease && rec.AssignedStaffId != callerStaffId && !canManageQueue)
        {
            return Result.Failure<AdminVerificationRequestDto>(
                DomainError.Conflict(VerificationErrors.AdminQueuePickAlreadyAssigned));
        }

        IReadOnlyDictionary<Guid, StaffDisplaySummary> staffMap = new Dictionary<Guid, StaffDisplaySummary>();
        if (isActiveLease && rec.AssignedStaffId.HasValue && (rec.AssignedStaffId == callerStaffId || canManageQueue))
        {
            staffMap = await staffSummaryReader.GetStaffDisplaySummariesByIdsAsync(
                [rec.AssignedStaffId.Value],
                cancellationToken);
        }

        var dto = await AdminVerificationDtoMapper.MapSingleAsync(
            rec,
            identityReader,
            staffMap,
            callerStaffId,
            canManageQueue,
            nowUtc,
            cancellationToken);

        return Result.Success(dto);
    }
}

public sealed class GetVerificationDocumentContentHandler(
    IVerificationApplicantRepository repository,
    IFileStorageService fileStorage,
    TimeProvider? timeProvider = null)
{
    public async Task<Result<RetrievedFileStream>> HandleAsync(
        Guid requestId,
        string documentType,
        Guid callerSubjectId,
        bool isAdminViewer,
        bool isSuperAdmin = false,
        CancellationToken cancellationToken = default,
        Guid? callerPortalAccountId = null)
    {
        if (requestId == Guid.Empty || string.IsNullOrWhiteSpace(documentType) || callerSubjectId == Guid.Empty)
        {
            return Result.Failure<RetrievedFileStream>(DomainError.NotFound(VerificationErrors.DocumentsGetNotFound));
        }

        var doc = await repository.GetStoredDocumentForAccessAsync(
            requestId,
            documentType.Trim().ToUpperInvariant(),
            cancellationToken);

        return await OpenAuthorizedStreamAsync(
            doc, callerSubjectId, isAdminViewer, isSuperAdmin, callerPortalAccountId, cancellationToken);
    }

    public async Task<Result<RetrievedFileStream>> HandleByIdAsync(
        Guid attachmentId,
        Guid callerSubjectId,
        bool isAdminViewer,
        bool isSuperAdmin = false,
        CancellationToken cancellationToken = default,
        Guid? callerPortalAccountId = null)
    {
        if (attachmentId == Guid.Empty || callerSubjectId == Guid.Empty)
        {
            return Result.Failure<RetrievedFileStream>(DomainError.NotFound(VerificationErrors.DocumentsGetNotFound));
        }

        var doc = await repository.GetStoredDocumentByIdAsync(attachmentId, cancellationToken);
        return await OpenAuthorizedStreamAsync(
            doc, callerSubjectId, isAdminViewer, isSuperAdmin, callerPortalAccountId, cancellationToken);
    }

    private async Task<Result<RetrievedFileStream>> OpenAuthorizedStreamAsync(
        StoredDocumentAccessDto? doc,
        Guid callerSubjectId,
        bool isAdminViewer,
        bool isSuperAdmin,
        Guid? callerPortalAccountId,
        CancellationToken cancellationToken)
    {
        if (doc is null)
        {
            return Result.Failure<RetrievedFileStream>(DomainError.NotFound(VerificationErrors.DocumentsGetNotFound));
        }

        if (!isAdminViewer)
        {
            if (doc.OwnerUserId != callerSubjectId
                || !callerPortalAccountId.HasValue
                || callerPortalAccountId.Value == Guid.Empty
                || doc.PortalAccountId != callerPortalAccountId.Value)
            {
                return Result.Failure<RetrievedFileStream>(DomainError.Forbidden(VerificationErrors.DocumentsGetForbidden));
            }
        }
        else if (!isSuperAdmin)
        {
            var utcNow = (timeProvider ?? TimeProvider.System).GetUtcNow();
            var isLeasedByAnotherStaff = doc.AssignedStaffId.HasValue
                && doc.AssignedStaffId.Value != callerSubjectId
                && (!doc.AssignmentExpiresAt.HasValue || doc.AssignmentExpiresAt.Value > utcNow);

            if (isLeasedByAnotherStaff)
            {
                return Result.Failure<RetrievedFileStream>(
                    DomainError.Conflict(VerificationErrors.AdminQueuePickAlreadyAssigned));
            }
        }

        var stream = await fileStorage.OpenReadAsync(doc.FileStorageKey, cancellationToken);
        if (stream is null)
        {
            return Result.Failure<RetrievedFileStream>(DomainError.NotFound(VerificationErrors.DocumentsGetNotFound));
        }

        return Result.Success(stream);
    }
}

public sealed class RejectionReasonsHandler(
    IVerificationQueueRepository repository,
    Hamoola.BuildingBlocks.Contracts.IStaffAuditWriter? auditWriter = null)
{
    private static readonly System.Text.RegularExpressions.Regex CodePattern =
        new(@"^[A-Z0-9_]{2,60}$", System.Text.RegularExpressions.RegexOptions.Compiled | System.Text.RegularExpressions.RegexOptions.CultureInvariant);

    private static readonly HashSet<string> ValidSections = new(StringComparer.Ordinal)
    {
        "PERSONAL_ID",
        "DRIVER_LICENSE",
        "COMMERCIAL_GUARANTEE",
        "COMPANY_DOCS",
        "TRANSPORT_LICENSE"
    };

    public async Task<Result<IReadOnlyList<RejectionReasonDto>>> ListAsync(
        bool activeOnly,
        CancellationToken cancellationToken)
    {
        var reasons = await repository.ListRejectionReasonsAsync(activeOnly, cancellationToken);
        return Result.Success(reasons);
    }

    public Task<Result<RejectionReasonDto>> UpsertAsync(
        UpsertRejectionReasonRequest request,
        CancellationToken cancellationToken) =>
        UpsertAsync(request, null, cancellationToken);

    public async Task<Result<RejectionReasonDto>> UpsertAsync(
        UpsertRejectionReasonRequest request,
        Guid? actorStaffId,
        CancellationToken cancellationToken)
    {
        var normalizedCode = request.Code?.Trim().ToUpperInvariant() ?? string.Empty;
        var titleAr = request.TitleAr?.Trim() ?? string.Empty;
        var titleEn = request.TitleEn?.Trim() ?? string.Empty;
        var rejectType = request.DefaultRejectType?.Trim().ToUpperInvariant() ?? string.Empty;
        var sections = (request.ApplicableSections ?? [])
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .Select(s => s.Trim().ToUpperInvariant())
            .Distinct(StringComparer.Ordinal)
            .ToArray();

        if (!CodePattern.IsMatch(normalizedCode) ||
            titleAr.Length is 0 or > 150 ||
            titleEn.Length is 0 or > 150 ||
            sections.Length == 0 ||
            sections.Any(s => !ValidSections.Contains(s)) ||
            rejectType is not ("RETRY" or "FINAL") ||
            request.SortOrder < 0)
        {
            return Result.Failure<RejectionReasonDto>(
                DomainError.Validation(VerificationErrors.RejectionReasonsInvalidInput));
        }

        var normalizedRequest = request with
        {
            Code = normalizedCode,
            TitleAr = titleAr,
            TitleEn = titleEn,
            DefaultRejectType = rejectType,
            ApplicableSections = sections
        };

        var saved = await repository.UpsertRejectionReasonAsync(normalizedRequest, cancellationToken);
        if (saved is null)
        {
            return Result.Failure<RejectionReasonDto>(
                DomainError.Conflict(VerificationErrors.RejectionReasonsConcurrencyConflict));
        }

        if (auditWriter is not null && actorStaffId is { } actorId && actorId != Guid.Empty)
        {
            await auditWriter.WriteAsync(
                new Hamoola.BuildingBlocks.Contracts.StaffAuditEntry(
                    actorId,
                    "VERIFICATION_REJECTION_REASON_UPSERTED",
                    "verification",
                    "rejection_reasons",
                    null,
                    "SUPER_ADMIN",
                    $"{saved.Code} ({saved.DefaultRejectType}, active={saved.IsActive})"),
                cancellationToken);
        }

        return Result.Success(saved);
    }
}

public sealed record PagedVerificationAuditEventsDto(
    IReadOnlyList<VerificationAuditEventDto> Items,
    PaginationMeta Pagination);

public sealed class VerificationAuditEventsHandler(IVerificationQueueRepository repository)
{
    public async Task<Result<PagedVerificationAuditEventsDto>> ListAsync(
        Guid requestId,
        int page = 1,
        int pageSize = 50,
        CancellationToken cancellationToken = default)
    {
        if (requestId == Guid.Empty)
        {
            return Result.Failure<PagedVerificationAuditEventsDto>(
                DomainError.NotFound(VerificationErrors.AdminQueueNotFound));
        }

        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 1, 100);

        var (items, totalCount) = await repository.ListAuditEventsAsync(
            requestId,
            safePage,
            safePageSize,
            cancellationToken);

        var hasNextPage = safePage * safePageSize < totalCount;
        return Result.Success(new PagedVerificationAuditEventsDto(
            items,
            new PaginationMeta(safePage, safePageSize, totalCount, hasNextPage)));
    }
}
