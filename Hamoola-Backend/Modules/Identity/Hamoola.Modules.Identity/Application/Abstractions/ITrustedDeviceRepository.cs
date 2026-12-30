using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Domain.Entities;

namespace Hamoola.Modules.Identity.Application.Abstractions;

/// <summary>Persistence port for managing user trusted devices in <c>identity.trusted_devices</c>.</summary>
public interface ITrustedDeviceRepository
{
    Task<TrustedDevice?> GetActiveByUserAndDeviceIdAsync(
        Guid userId,
        string deviceId,
        CancellationToken cancellationToken);

    Task<TrustedDevice?> GetActiveByIdAsync(
        Guid userId,
        Guid deviceRecordId,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<TrustedDevice>> ListActiveByUserAsync(
        Guid userId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<int> CountActiveByUserAsync(
        Guid userId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<TrustedDevice?> GetActivePrimaryByUserAsync(
        Guid userId,
        CancellationToken cancellationToken);

    Task<TrustedDevice> AddAsync(
        TrustedDevice device,
        CancellationToken cancellationToken);

    Task UpdateAsync(
        TrustedDevice device,
        CancellationToken cancellationToken);

    Task<Result> PromoteToPrimaryAsync(
        Guid userId,
        Guid deviceRecordId,
        DateTimeOffset? demotedSecondaryTrustExpiresAt,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<Result> RevokeDeviceAsync(
        Guid userId,
        Guid deviceRecordId,
        bool allowRevokePrimary,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task RevokeSecondaryDevicesAsync(
        Guid userId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<Result> ResetPrimaryDeviceAsync(
        Guid userId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<Result<int>> RevokeAllDevicesAsync(
        Guid userId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);
}
