using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Domain;

namespace Hamoola.Modules.Staff.Application.Features.SystemSettings;

public sealed record UpdateSystemSettingCommand(
    string Key,
    string ValueText,
    int ExpectedVersion,
    Guid ActorStaffId,
    string? Reason,
    string? RowVersion = null);

public sealed class UpdateSystemSettingHandler(
    ISystemSettingsRepository repository,
    TimeProvider timeProvider,
    IVerificationQueueRealtimeNotifier? queueNotifier = null)
{
    private const string ManagePermission = "settings.manage";

    public async Task<Result<SystemSettingDto>> HandleAsync(
        UpdateSystemSettingCommand command,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(command.Key))
        {
            return Result.Failure<SystemSettingDto>(
                DomainError.NotFound(StaffErrors.SystemSettingsUpdateNotFound));
        }

        var hasPermission = await repository.StaffHasActivePermissionAsync(
            command.ActorStaffId,
            ManagePermission,
            cancellationToken);

        if (!hasPermission)
        {
            return Result.Failure<SystemSettingDto>(
                DomainError.Forbidden(StaffErrors.SystemSettingsUpdateForbidden));
        }

        var normalizedKey = command.Key.Trim().ToLowerInvariant();
        var entity = await repository.GetTrackedForUpdateAsync(normalizedKey, cancellationToken);
        if (entity is null)
        {
            return Result.Failure<SystemSettingDto>(
                DomainError.NotFound(StaffErrors.SystemSettingsUpdateNotFound));
        }

        if (entity.Version != command.ExpectedVersion)
        {
            return Result.Failure<SystemSettingDto>(
                DomainError.Conflict(StaffErrors.SystemSettingsUpdateConcurrencyConflict));
        }

        if (command.RowVersion is not null &&
            (!RowVersionToken.TryParse(command.RowVersion, out var expectedXmin) || entity.RowVersion != expectedXmin))
        {
            return Result.Failure<SystemSettingDto>(
                DomainError.Conflict(StaffErrors.SystemSettingsUpdateConcurrencyConflict));
        }

        var updateResult = entity.TryUpdateValue(
            command.ValueText,
            command.ActorStaffId,
            timeProvider.GetUtcNow());

        if (updateResult.IsFailure)
        {
            return Result.Failure<SystemSettingDto>(updateResult.Error);
        }

        var saved = await repository.SaveUpdatedSettingAsync(
            entity,
            command.ExpectedVersion,
            updateResult.Value,
            command.ActorStaffId,
            command.Reason,
            cancellationToken);

        if (!saved)
        {
            return Result.Failure<SystemSettingDto>(
                DomainError.Conflict(StaffErrors.SystemSettingsUpdateConcurrencyConflict));
        }

        if (string.Equals(entity.Category, "VERIFICATION_QUEUE", StringComparison.OrdinalIgnoreCase))
        {
            queueNotifier?.NotifyQueueChanged("SETTINGS_UPDATED");
        }

        var dto = await repository.GetByKeyAsync(normalizedKey, cancellationToken);
        return dto is not null
            ? Result.Success(dto)
            : Result.Failure<SystemSettingDto>(DomainError.NotFound(StaffErrors.SystemSettingsUpdateNotFound));
    }
}
