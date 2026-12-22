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

public sealed class ListAdminVerificationRequestsHandler(
    IVerificationQueueRepository repository,
    IIdentityReader identityReader,
    IStaffSummaryReader staffSummaryReader,
    TimeProvider timeProvider)
{
    public async Task<Result<IReadOnlyList<AdminVerificationRequestDto>>> HandleAsync(
        string? status,
        string? requestType,
        string? scope,
        Guid callerStaffId,
        bool canManageQueue,
        CancellationToken cancellationToken)
    {
        if (callerStaffId == Guid.Empty)
        {
            return Result.Failure<IReadOnlyList<AdminVerificationRequestDto>>(DomainError.Unauthorized("Common.Auth.Unauthorized"));
        }

        var normalizedStatus = string.IsNullOrWhiteSpace(status) ? null : status.Trim().ToUpperInvariant();
        var normalizedType = string.IsNullOrWhiteSpace(requestType) ? null : requestType.Trim().ToUpperInvariant();
        var normalizedScope = string.IsNullOrWhiteSpace(scope) ? null : scope.Trim().ToUpperInvariant();

        if (string.Equals(normalizedScope, "TEAM", StringComparison.Ordinal) && !canManageQueue)
        {
            return Result.Failure<IReadOnlyList<AdminVerificationRequestDto>>(
                DomainError.Forbidden(VerificationErrors.AdminQueueForbidden));
        }

        var superAdminStaffIds = await staffSummaryReader.GetSuperAdminStaffIdsAsync(cancellationToken);
        var records = await repository.ListAdminVerificationRequestsAsync(
            normalizedStatus,
            normalizedType,
            normalizedScope,
            callerStaffId,
            canManageQueue,
            superAdminStaffIds,
            cancellationToken);

        var items = await AdminVerificationDtoMapper.MapListAsync(
            records,
            identityReader,
            staffSummaryReader,
            callerStaffId,
            canManageQueue,
            timeProvider.GetUtcNow(),
            cancellationToken);

        return Result.Success(items);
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
    IFileStorageService fileStorage)
{
    public async Task<Result<RetrievedFileStream>> HandleAsync(
        Guid requestId,
        string documentType,
        Guid callerSubjectId,
        bool isAdminViewer,
        CancellationToken cancellationToken)
    {
        if (requestId == Guid.Empty || string.IsNullOrWhiteSpace(documentType) || callerSubjectId == Guid.Empty)
        {
            return Result.Failure<RetrievedFileStream>(DomainError.NotFound(VerificationErrors.DocumentsGetNotFound));
        }

        var doc = await repository.GetStoredDocumentForAccessAsync(
            requestId,
            documentType.Trim().ToUpperInvariant(),
            cancellationToken);

        if (doc is null)
        {
            return Result.Failure<RetrievedFileStream>(DomainError.NotFound(VerificationErrors.DocumentsGetNotFound));
        }

        if (!isAdminViewer && doc.OwnerUserId != callerSubjectId)
        {
            return Result.Failure<RetrievedFileStream>(DomainError.Forbidden(VerificationErrors.DocumentsGetForbidden));
        }

        var stream = await fileStorage.OpenReadAsync(doc.FileStorageKey, cancellationToken);
        if (stream is null)
        {
            return Result.Failure<RetrievedFileStream>(DomainError.NotFound(VerificationErrors.DocumentsGetNotFound));
        }

        return Result.Success(stream);
    }
}
