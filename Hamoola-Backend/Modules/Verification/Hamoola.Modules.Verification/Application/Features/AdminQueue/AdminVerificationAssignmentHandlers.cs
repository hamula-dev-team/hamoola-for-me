using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Verification.Application.Abstractions;
using Hamoola.Modules.Verification.Domain;

namespace Hamoola.Modules.Verification.Application.Features.AdminQueue;

public sealed class PickVerificationRequestHandler(
    IVerificationQueueRepository repository,
    ISystemSettingsReader settingsReader,
    IIdentityReader identityReader,
    IStaffSummaryReader staffSummaryReader,
    TimeProvider timeProvider,
    IVerificationQueueRealtimeNotifier? queueNotifier = null)
{
    public async Task<Result<AdminVerificationRequestDto>> HandleAsync(
        PickVerificationCommand command,
        bool canManageQueue,
        CancellationToken cancellationToken)
    {
        if (command.RequestId == Guid.Empty || command.StaffId == Guid.Empty)
        {
            return Result.Failure<AdminVerificationRequestDto>(DomainError.NotFound(VerificationErrors.AdminQueueNotFound));
        }

        var (timeoutMinutes, maxActive) = await QueuePolicyDefaults.ReadAsync(settingsReader, cancellationToken);
        var isSuperAdmin = await staffSummaryReader.IsSuperAdminAsync(command.StaffId, cancellationToken);

        var outcome = await repository.PickRequestAtomicAsync(
            command.RequestId,
            command.StaffId,
            timeoutMinutes,
            maxActive,
            ignoreMaxLimit: isSuperAdmin,
            cancellationToken);

        if (!outcome.Succeeded || outcome.Request is null)
        {
            return Result.Failure<AdminVerificationRequestDto>(outcome.ErrorCode switch
            {
                VerificationErrors.AdminQueueNotFound => DomainError.NotFound(VerificationErrors.AdminQueueNotFound),
                VerificationErrors.AdminQueuePickAlreadyAssigned => DomainError.Conflict(VerificationErrors.AdminQueuePickAlreadyAssigned),
                VerificationErrors.AdminQueuePickCooldownActive => DomainError.Conflict(VerificationErrors.AdminQueuePickCooldownActive),
                VerificationErrors.AdminQueuePickMaxActiveReached => DomainError.Conflict(VerificationErrors.AdminQueuePickMaxActiveReached),
                VerificationErrors.AdminQueuePickForbidden => DomainError.Forbidden(VerificationErrors.AdminQueuePickForbidden),
                _ => DomainError.Conflict(VerificationErrors.AdminQueuePickInvalidStatus)
            });
        }

        var staffMap = await staffSummaryReader.GetStaffDisplaySummariesByIdsAsync([command.StaffId], cancellationToken);
        var dto = await AdminVerificationDtoMapper.MapSingleAsync(
            outcome.Request,
            identityReader,
            staffMap,
            command.StaffId,
            canManageQueue,
            timeProvider.GetUtcNow(),
            cancellationToken);

        queueNotifier?.NotifyQueueChanged("REQUEST_PICKED");
        return Result.Success(dto);
    }
}

public sealed class SaveVerificationReviewDraftHandler(
    IVerificationQueueRepository repository,
    IIdentityReader identityReader,
    IStaffSummaryReader staffSummaryReader,
    TimeProvider timeProvider)
{
    public async Task<Result<AdminVerificationRequestDto>> HandleAsync(
        SaveVerificationReviewDraftCommand command,
        bool canManageQueue,
        CancellationToken cancellationToken)
    {
        if (command.RequestId == Guid.Empty || command.StaffId == Guid.Empty)
        {
            return Result.Failure<AdminVerificationRequestDto>(DomainError.Validation(VerificationErrors.AdminQueueSaveDraftInvalidData));
        }

        var outcome = await repository.SaveReviewDraftAtomicAsync(
            command.RequestId,
            command.StaffId,
            command.AssignmentVersion,
            command.DraftData,
            command.Notes,
            cancellationToken);

        if (!outcome.Succeeded || outcome.Request is null)
        {
            return Result.Failure<AdminVerificationRequestDto>(outcome.ErrorCode switch
            {
                VerificationErrors.AdminQueueNotFound => DomainError.NotFound(VerificationErrors.AdminQueueNotFound),
                VerificationErrors.AdminQueueSaveDraftAssignmentStale => DomainError.Conflict(VerificationErrors.AdminQueueSaveDraftAssignmentStale),
                VerificationErrors.AdminQueueSaveDraftInvalidData => DomainError.Validation(VerificationErrors.AdminQueueSaveDraftInvalidData),
                _ => DomainError.Conflict(VerificationErrors.AdminQueueSaveDraftInvalidStatus)
            });
        }

        var staffMap = await staffSummaryReader.GetStaffDisplaySummariesByIdsAsync([command.StaffId], cancellationToken);
        var dto = await AdminVerificationDtoMapper.MapSingleAsync(
            outcome.Request,
            identityReader,
            staffMap,
            command.StaffId,
            canManageQueue,
            timeProvider.GetUtcNow(),
            cancellationToken);

        return Result.Success(dto);
    }
}

public sealed class ReturnVerificationRequestHandler(
    IVerificationQueueRepository repository,
    ISystemSettingsReader settingsReader,
    IIdentityReader identityReader,
    TimeProvider timeProvider,
    IVerificationQueueRealtimeNotifier? queueNotifier = null)
{
    public async Task<Result<AdminVerificationRequestDto>> HandleAsync(
        ReturnVerificationCommand command,
        bool canManageQueue,
        CancellationToken cancellationToken)
    {
        if (command.RequestId == Guid.Empty || command.ActorStaffId == Guid.Empty)
        {
            return Result.Failure<AdminVerificationRequestDto>(DomainError.NotFound(VerificationErrors.AdminQueueNotFound));
        }

        if (!command.VoluntaryClose && !canManageQueue)
        {
            return Result.Failure<AdminVerificationRequestDto>(DomainError.Forbidden(VerificationErrors.AdminQueueReturnForbidden));
        }

        var cooldownMinutes = await QueuePolicyDefaults.ReadCooldownMinutesAsync(settingsReader, cancellationToken);

        var outcome = await repository.ReturnRequestToQueueAtomicAsync(
            command.RequestId,
            command.ActorStaffId,
            command.AssignmentVersion,
            command.DraftData,
            command.Notes,
            command.VoluntaryClose,
            cooldownMinutes,
            cancellationToken);

        if (!outcome.Succeeded || outcome.Request is null)
        {
            return Result.Failure<AdminVerificationRequestDto>(outcome.ErrorCode switch
            {
                VerificationErrors.AdminQueueNotFound => DomainError.NotFound(VerificationErrors.AdminQueueNotFound),
                VerificationErrors.AdminQueueReturnForbidden => DomainError.Forbidden(VerificationErrors.AdminQueueReturnForbidden),
                VerificationErrors.AdminQueueReturnAssignmentStale => DomainError.Conflict(VerificationErrors.AdminQueueReturnAssignmentStale),
                VerificationErrors.AdminQueueSaveDraftInvalidData => DomainError.Validation(VerificationErrors.AdminQueueSaveDraftInvalidData),
                _ => DomainError.Conflict(VerificationErrors.AdminQueueReturnInvalidStatus)
            });
        }

        var dto = await AdminVerificationDtoMapper.MapSingleAsync(
            outcome.Request,
            identityReader,
            new Dictionary<Guid, StaffDisplaySummary>(),
            command.ActorStaffId,
            canManageQueue,
            timeProvider.GetUtcNow(),
            cancellationToken);

        queueNotifier?.NotifyQueueChanged(command.VoluntaryClose ? "REQUEST_VOLUNTARY_CLOSED" : "REQUEST_UNLOCKED");
        return Result.Success(dto);
    }
}

public sealed class TakeoverVerificationRequestHandler(
    IVerificationQueueRepository repository,
    ISystemSettingsReader settingsReader,
    IIdentityReader identityReader,
    IStaffSummaryReader staffSummaryReader,
    TimeProvider timeProvider,
    IVerificationQueueRealtimeNotifier? queueNotifier = null)
{
    public async Task<Result<AdminVerificationRequestDto>> HandleAsync(
        TakeoverVerificationCommand command,
        CancellationToken cancellationToken)
    {
        if (command.RequestId == Guid.Empty || command.ActorStaffId == Guid.Empty)
        {
            return Result.Failure<AdminVerificationRequestDto>(DomainError.NotFound(VerificationErrors.AdminQueueNotFound));
        }

        var (timeoutMinutes, maxActive) = await QueuePolicyDefaults.ReadAsync(settingsReader, cancellationToken);
        var cooldownMinutes = await QueuePolicyDefaults.ReadCooldownMinutesAsync(settingsReader, cancellationToken);
        var isSuperAdmin = await staffSummaryReader.IsSuperAdminAsync(command.ActorStaffId, cancellationToken);

        var outcome = await repository.TakeoverRequestAtomicAsync(
            command.RequestId,
            command.ActorStaffId,
            timeoutMinutes,
            maxActive,
            ignoreMaxLimit: isSuperAdmin,
            cooldownMinutes,
            cancellationToken);

        if (!outcome.Succeeded || outcome.Request is null)
        {
            return Result.Failure<AdminVerificationRequestDto>(outcome.ErrorCode switch
            {
                VerificationErrors.AdminQueueNotFound => DomainError.NotFound(VerificationErrors.AdminQueueNotFound),
                VerificationErrors.AdminQueueTakeoverForbidden => DomainError.Forbidden(VerificationErrors.AdminQueueTakeoverForbidden),
                VerificationErrors.AdminQueueTakeoverMaxActiveReached => DomainError.Conflict(VerificationErrors.AdminQueueTakeoverMaxActiveReached),
                _ => DomainError.Conflict(VerificationErrors.AdminQueueTakeoverInvalidStatus)
            });
        }

        var staffMap = await staffSummaryReader.GetStaffDisplaySummariesByIdsAsync([command.ActorStaffId], cancellationToken);
        var dto = await AdminVerificationDtoMapper.MapSingleAsync(
            outcome.Request,
            identityReader,
            staffMap,
            command.ActorStaffId,
            canManageQueue: true,
            timeProvider.GetUtcNow(),
            cancellationToken);

        queueNotifier?.NotifyQueueChanged("REQUEST_TAKEN_OVER");
        return Result.Success(dto);
    }
}

public sealed class CloseVerificationRequestHandler(
    IVerificationQueueRepository repository,
    IVerificationQueueRealtimeNotifier? queueNotifier = null)
{
    public async Task<Result<CloseVerificationOutcome>> HandleAsync(
        CloseVerificationCommand command,
        CancellationToken cancellationToken)
    {
        if (command.RequestId == Guid.Empty || command.ActorStaffId == Guid.Empty)
        {
            return Result.Failure<CloseVerificationOutcome>(DomainError.NotFound(VerificationErrors.AdminQueueNotFound));
        }

        var outcome = await repository.CloseRequestAtomicAsync(
            command.RequestId,
            command.ActorStaffId,
            command.Reason,
            command.AssignmentVersion,
            cancellationToken);

        if (!outcome.Succeeded)
        {
            return Result.Failure<CloseVerificationOutcome>(outcome.ErrorCode switch
            {
                VerificationErrors.AdminQueueNotFound => DomainError.NotFound(VerificationErrors.AdminQueueNotFound),
                VerificationErrors.AdminQueueCloseForbidden => DomainError.Forbidden(VerificationErrors.AdminQueueCloseForbidden),
                VerificationErrors.AdminQueueCloseAssignmentStale => DomainError.Conflict(VerificationErrors.AdminQueueCloseAssignmentStale),
                _ => DomainError.Conflict(VerificationErrors.AdminQueueCloseInvalidStatus)
            });
        }

        queueNotifier?.NotifyQueueChanged("REQUEST_CLOSED");
        return Result.Success(outcome);
    }
}

public sealed class AcknowledgeStaffQueueNoticeHandler(IVerificationQueueRepository repository)
{
    public async Task<Result<bool>> HandleAsync(
        Guid staffId,
        Guid requestId,
        CancellationToken cancellationToken)
    {
        if (staffId == Guid.Empty || requestId == Guid.Empty)
        {
            return Result.Failure<bool>(DomainError.NotFound(VerificationErrors.AdminQueueNotFound));
        }

        await repository.AcknowledgeStaffNoticeAsync(staffId, requestId, cancellationToken);
        return Result.Success(true);
    }
}
