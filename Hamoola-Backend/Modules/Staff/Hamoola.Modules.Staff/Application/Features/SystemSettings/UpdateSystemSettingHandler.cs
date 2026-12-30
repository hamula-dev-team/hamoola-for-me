using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Domain;
using Hamoola.Modules.Staff.Domain.Entities;

namespace Hamoola.Modules.Staff.Application.Features.SystemSettings;

public sealed record UpdateSystemSettingCommand(
    string Key,
    string ValueText,
    int ExpectedVersion,
    Guid ActorStaffId,
    string? Reason,
    string? RowVersion = null);

public sealed record BatchUpdateSystemSettingItem(
    string Key,
    string ValueText,
    int ExpectedVersion,
    string? RowVersion = null);

public sealed record BatchUpdateSystemSettingsCommand(
    IReadOnlyList<BatchUpdateSystemSettingItem> Items,
    Guid ActorStaffId,
    string? Reason);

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

        if (entity.IsSensitive && IsSensitiveSecretUnchanged(command.ValueText))
        {
            if (!entity.IsEditable)
            {
                return Result.Failure<SystemSettingDto>(
                    DomainError.Forbidden(StaffErrors.SystemSettingsUpdateReadOnly));
            }

            var existingDto = await repository.GetByKeyAsync(normalizedKey, cancellationToken);
            return existingDto is not null
                ? Result.Success(existingDto)
                : Result.Failure<SystemSettingDto>(DomainError.NotFound(StaffErrors.SystemSettingsUpdateNotFound));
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

    public async Task<Result<IReadOnlyList<SystemSettingDto>>> HandleBatchAsync(
        BatchUpdateSystemSettingsCommand command,
        CancellationToken cancellationToken)
    {
        if (command.Items is not { Count: > 0 })
        {
            return Result.Failure<IReadOnlyList<SystemSettingDto>>(
                DomainError.Validation(StaffErrors.SystemSettingsUpdateInvalidValue));
        }

        var hasPermission = await repository.StaffHasActivePermissionAsync(
            command.ActorStaffId,
            ManagePermission,
            cancellationToken);

        if (!hasPermission)
        {
            return Result.Failure<IReadOnlyList<SystemSettingDto>>(
                DomainError.Forbidden(StaffErrors.SystemSettingsUpdateForbidden));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var seenKeys = new HashSet<string>(StringComparer.Ordinal);
        var prepared = new List<(SystemSetting Setting, int ExpectedVersion, string OldValue)>(command.Items.Count);
        var orderedKeys = new List<string>(command.Items.Count);
        var hasVerificationQueueChange = false;

        foreach (var item in command.Items)
        {
            if (string.IsNullOrWhiteSpace(item.Key))
            {
                return Result.Failure<IReadOnlyList<SystemSettingDto>>(
                    DomainError.NotFound(StaffErrors.SystemSettingsUpdateNotFound));
            }

            var normalizedKey = item.Key.Trim().ToLowerInvariant();
            if (!seenKeys.Add(normalizedKey))
            {
                return Result.Failure<IReadOnlyList<SystemSettingDto>>(
                    DomainError.Validation(StaffErrors.SystemSettingsUpdateInvalidValue));
            }

            var entity = await repository.GetTrackedForUpdateAsync(normalizedKey, cancellationToken);
            if (entity is null)
            {
                return Result.Failure<IReadOnlyList<SystemSettingDto>>(
                    DomainError.NotFound(StaffErrors.SystemSettingsUpdateNotFound));
            }

            if (entity.Version != item.ExpectedVersion)
            {
                return Result.Failure<IReadOnlyList<SystemSettingDto>>(
                    DomainError.Conflict(StaffErrors.SystemSettingsUpdateConcurrencyConflict));
            }

            if (item.RowVersion is not null &&
                (!RowVersionToken.TryParse(item.RowVersion, out var expectedXmin) || entity.RowVersion != expectedXmin))
            {
                return Result.Failure<IReadOnlyList<SystemSettingDto>>(
                    DomainError.Conflict(StaffErrors.SystemSettingsUpdateConcurrencyConflict));
            }

            orderedKeys.Add(entity.Key);

            if (entity.IsSensitive && IsSensitiveSecretUnchanged(item.ValueText))
            {
                if (!entity.IsEditable)
                {
                    return Result.Failure<IReadOnlyList<SystemSettingDto>>(
                        DomainError.Forbidden(StaffErrors.SystemSettingsUpdateReadOnly));
                }

                continue;
            }

            var updateResult = entity.TryUpdateValue(item.ValueText, command.ActorStaffId, nowUtc);
            if (updateResult.IsFailure)
            {
                return Result.Failure<IReadOnlyList<SystemSettingDto>>(updateResult.Error);
            }

            if (string.Equals(entity.Category, "VERIFICATION_QUEUE", StringComparison.OrdinalIgnoreCase))
            {
                hasVerificationQueueChange = true;
            }

            prepared.Add((entity, item.ExpectedVersion, updateResult.Value));
        }

        if (prepared.Count > 0)
        {
            var saved = await repository.SaveBatchUpdatedSettingsAsync(
                prepared,
                command.ActorStaffId,
                command.Reason,
                cancellationToken);

            if (!saved)
            {
                return Result.Failure<IReadOnlyList<SystemSettingDto>>(
                    DomainError.Conflict(StaffErrors.SystemSettingsUpdateConcurrencyConflict));
            }
        }

        if (hasVerificationQueueChange)
        {
            queueNotifier?.NotifyQueueChanged("SETTINGS_UPDATED");
        }

        var updatedDtos = new List<SystemSettingDto>(orderedKeys.Count);
        foreach (var key in orderedKeys)
        {
            var dto = await repository.GetByKeyAsync(key, cancellationToken);
            if (dto is not null)
            {
                updatedDtos.Add(dto);
            }
        }

        return Result.Success<IReadOnlyList<SystemSettingDto>>(updatedDtos);
    }

    private static bool IsSensitiveSecretUnchanged(string? valueText)
        => string.IsNullOrWhiteSpace(valueText) ||
           string.Equals(valueText.Trim(), SystemSetting.MaskedSecretSentinel, StringComparison.Ordinal);
}
