using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Domain;

namespace Hamoola.Modules.Administration.Application.Features.SystemSettings;

public sealed record UpdateSystemSettingCommand(
    string Key,
    string ValueText,
    int ExpectedVersion,
    Guid ActorStaffId,
    string? Reason);

public sealed class UpdateSystemSettingHandler(
    ISystemSettingsRepository repository,
    TimeProvider timeProvider)
{
    private const string ManagePermission = "administration.settings.manage";

    public async Task<Result<SystemSettingDto>> HandleAsync(
        UpdateSystemSettingCommand command,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(command.Key))
        {
            return Result.Failure<SystemSettingDto>(
                Error.NotFound(AdministrationErrors.SystemSettingsUpdateNotFound));
        }

        var hasPermission = await repository.StaffHasActivePermissionAsync(
            command.ActorStaffId,
            ManagePermission,
            cancellationToken);

        if (!hasPermission)
        {
            return Result.Failure<SystemSettingDto>(
                Error.Forbidden(AdministrationErrors.SystemSettingsUpdateForbidden));
        }

        var normalizedKey = command.Key.Trim().ToLowerInvariant();
        var entity = await repository.GetTrackedForUpdateAsync(normalizedKey, cancellationToken);
        if (entity is null)
        {
            return Result.Failure<SystemSettingDto>(
                Error.NotFound(AdministrationErrors.SystemSettingsUpdateNotFound));
        }

        if (entity.Version != command.ExpectedVersion)
        {
            return Result.Failure<SystemSettingDto>(
                Error.Conflict(AdministrationErrors.SystemSettingsUpdateConcurrencyConflict));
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
                Error.Conflict(AdministrationErrors.SystemSettingsUpdateConcurrencyConflict));
        }

        var dto = await repository.GetByKeyAsync(normalizedKey, cancellationToken);
        return dto is not null
            ? Result.Success(dto)
            : Result.Failure<SystemSettingDto>(Error.NotFound(AdministrationErrors.SystemSettingsUpdateNotFound));
    }
}
