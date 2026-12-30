using System.Text.Json;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence;

internal sealed class TrustedDeviceRepository(IdentityDbContext dbContext) : ITrustedDeviceRepository
{
    public async Task<TrustedDevice?> GetActiveByUserAndDeviceIdAsync(
        Guid userId,
        string deviceId,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty || string.IsNullOrWhiteSpace(deviceId))
        {
            return null;
        }

        var trimmed = deviceId.Trim();
        return await dbContext.TrustedDevices
            .FirstOrDefaultAsync(
                x => x.UserId == userId && x.DeviceId == trimmed && x.RevokedAt == null,
                cancellationToken);
    }

    public async Task<TrustedDevice?> GetActiveByIdAsync(
        Guid userId,
        Guid deviceRecordId,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty || deviceRecordId == Guid.Empty)
        {
            return null;
        }

        return await dbContext.TrustedDevices
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.UserId == userId && x.Id == deviceRecordId && x.RevokedAt == null,
                cancellationToken);
    }

    public async Task<IReadOnlyList<TrustedDevice>> ListActiveByUserAsync(
        Guid userId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        return await dbContext.TrustedDevices
            .AsNoTracking()
            .Where(x => x.UserId == userId &&
                        x.RevokedAt == null &&
                        (x.TrustExpiresAt == null || x.TrustExpiresAt > nowUtc))
            .OrderByDescending(x => x.IsPrimary)
            .ThenByDescending(x => x.LastLoginAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<int> CountActiveByUserAsync(
        Guid userId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        return await dbContext.TrustedDevices
            .AsNoTracking()
            .CountAsync(
                x => x.UserId == userId &&
                     x.RevokedAt == null &&
                     (x.TrustExpiresAt == null || x.TrustExpiresAt > nowUtc),
                cancellationToken);
    }

    public async Task<TrustedDevice?> GetActivePrimaryByUserAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        return await dbContext.TrustedDevices
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.UserId == userId && x.IsPrimary && x.RevokedAt == null,
                cancellationToken);
    }

    public async Task<TrustedDevice> AddAsync(
        TrustedDevice device,
        CancellationToken cancellationToken)
    {
        dbContext.TrustedDevices.Add(device);
        await dbContext.SaveChangesAsync(cancellationToken);
        return device;
    }

    public async Task UpdateAsync(
        TrustedDevice device,
        CancellationToken cancellationToken)
    {
        dbContext.TrustedDevices.Update(device);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task<Result> PromoteToPrimaryAsync(
        Guid userId,
        Guid deviceRecordId,
        DateTimeOffset? demotedSecondaryTrustExpiresAt,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        await using var ownedTx = dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            var devices = await dbContext.TrustedDevices
                .FromSqlInterpolated(
                    $"""
                    SELECT *
                    FROM identity.trusted_devices
                    WHERE user_id = {userId}
                      AND revoked_at IS NULL
                    FOR UPDATE
                    """)
                .ToListAsync(cancellationToken);

            var target = devices.FirstOrDefault(x => x.Id == deviceRecordId && x.IsActive(nowUtc));
            if (target is null)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.NotFound(IdentityErrors.AuthDevicesNotFound));
            }

            if (target.IsPrimary)
            {
                if (ownedTx is not null) await ownedTx.CommitAsync(cancellationToken);
                return Result.Success();
            }

            foreach (var currentPrimary in devices.Where(x => x.IsPrimary && x.Id != target.Id))
            {
                currentPrimary.DemoteFromPrimary(demotedSecondaryTrustExpiresAt, nowUtc);
            }

            await dbContext.SaveChangesAsync(cancellationToken);

            target.PromoteToPrimary(nowUtc);
            dbContext.Set<IdentityOutboxMessage>().Add(
                IdentityOutboxMessage.CreatePending(
                    "identity.device.promoted",
                    "Portal",
                    "DEVICE_PROMOTED_PRIMARY",
                    userId,
                    JsonSerializer.Serialize(new { userId, trustedDeviceId = target.Id }),
                    nowUtc));
            await dbContext.SaveChangesAsync(cancellationToken);

            if (ownedTx is not null)
            {
                await ownedTx.CommitAsync(cancellationToken);
            }

            return Result.Success();
        }
        catch
        {
            if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
            throw;
        }
    }

    public async Task<Result> RevokeDeviceAsync(
        Guid userId,
        Guid deviceRecordId,
        bool allowRevokePrimary,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        await using var ownedTx = dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            var device = await dbContext.TrustedDevices
                .FromSqlInterpolated(
                    $"""
                    SELECT *
                    FROM identity.trusted_devices
                    WHERE id = {deviceRecordId}
                      AND user_id = {userId}
                      AND revoked_at IS NULL
                    FOR UPDATE
                    """)
                .FirstOrDefaultAsync(cancellationToken);

            if (device is null)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.NotFound(
                    allowRevokePrimary ? IdentityErrors.AdminDevicesNotFound : IdentityErrors.AuthDevicesNotFound));
            }

            if (device.IsPrimary && !allowRevokePrimary)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.Conflict(IdentityErrors.AuthDevicesCannotRemovePrimary));
            }

            device.Revoke(reason, nowUtc);
            dbContext.Set<IdentityOutboxMessage>().Add(
                IdentityOutboxMessage.CreatePending(
                    "identity.device.removed",
                    "Portal",
                    reason,
                    userId,
                    JsonSerializer.Serialize(new { userId, trustedDeviceId = device.Id, reason }),
                    nowUtc));
            await dbContext.SaveChangesAsync(cancellationToken);

            await RevokeRefreshTokensForDeviceSqlAsync(device.Id, nowUtc, cancellationToken);

            if (ownedTx is not null)
            {
                await ownedTx.CommitAsync(cancellationToken);
            }

            return Result.Success();
        }
        catch
        {
            if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
            throw;
        }
    }

    public async Task RevokeSecondaryDevicesAsync(
        Guid userId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        await using var ownedTx = dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            var secondaries = await dbContext.TrustedDevices
                .Where(x => x.UserId == userId && !x.IsPrimary && x.RevokedAt == null)
                .ToListAsync(cancellationToken);

            if (secondaries.Count > 0)
            {
                foreach (var device in secondaries)
                {
                    device.Revoke(reason, nowUtc);
                }

                await dbContext.SaveChangesAsync(cancellationToken);

                var deviceIds = secondaries.Select(x => x.Id).ToList();
                await dbContext.Set<IdentityRefreshToken>()
                    .Where(x => x.TrustedDeviceId.HasValue &&
                                deviceIds.Contains(x.TrustedDeviceId.Value) &&
                                x.RevokedAt == null)
                    .ExecuteUpdateAsync(
                        setters => setters
                            .SetProperty(x => x.RevokedAt, nowUtc)
                            .SetProperty(x => x.RevokeReason, "DEVICE_UNTRUSTED"),
                        cancellationToken);
            }

            if (ownedTx is not null)
            {
                await ownedTx.CommitAsync(cancellationToken);
            }
        }
        catch
        {
            if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
            throw;
        }
    }

    public async Task<Result> ResetPrimaryDeviceAsync(
        Guid userId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var userStatus = await dbContext.Set<User>()
            .AsNoTracking()
            .Where(x => x.Id == userId)
            .Select(x => (UserGlobalStatus?)x.GlobalStatus)
            .FirstOrDefaultAsync(cancellationToken);

        if (userStatus is null)
        {
            return Result.Failure(DomainError.NotFound(IdentityErrors.AdminUsersNotFound));
        }

        if (userStatus == UserGlobalStatus.Deleted)
        {
            return Result.Failure(DomainError.Conflict(IdentityErrors.AdminUsersInvalidStateTransition));
        }

        await using var ownedTx = dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            var primaries = await dbContext.TrustedDevices
                .Where(x => x.UserId == userId && x.IsPrimary && x.RevokedAt == null)
                .ToListAsync(cancellationToken);

            foreach (var primary in primaries)
            {
                primary.Revoke(reason, nowUtc);
            }

            await dbContext.SaveChangesAsync(cancellationToken);

            foreach (var primary in primaries)
            {
                await RevokeRefreshTokensForDeviceSqlAsync(primary.Id, nowUtc, cancellationToken);
            }

            if (ownedTx is not null)
            {
                await ownedTx.CommitAsync(cancellationToken);
            }

            return Result.Success();
        }
        catch
        {
            if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
            throw;
        }
    }

    public async Task<Result<int>> RevokeAllDevicesAsync(
        Guid userId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var userStatus = await dbContext.Set<User>()
            .AsNoTracking()
            .Where(x => x.Id == userId)
            .Select(x => (UserGlobalStatus?)x.GlobalStatus)
            .FirstOrDefaultAsync(cancellationToken);

        if (userStatus is null)
        {
            return Result.Failure<int>(DomainError.NotFound(IdentityErrors.AdminUsersNotFound));
        }

        if (userStatus == UserGlobalStatus.Deleted)
        {
            return Result.Failure<int>(DomainError.Conflict(IdentityErrors.AdminUsersInvalidStateTransition));
        }

        await using var ownedTx = dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            var activeDevices = await dbContext.TrustedDevices
                .Where(x => x.UserId == userId && x.RevokedAt == null)
                .ToListAsync(cancellationToken);

            foreach (var device in activeDevices)
            {
                device.Revoke(reason, nowUtc);
            }

            await dbContext.SaveChangesAsync(cancellationToken);

            await dbContext.Database.ExecuteSqlInterpolatedAsync(
                $"""
                UPDATE identity.refresh_tokens
                SET revoked_at = {nowUtc},
                    revoke_reason = 'DEVICE_UNTRUSTED'
                WHERE user_id = {userId}
                  AND revoked_at IS NULL
                """,
                cancellationToken);

            if (ownedTx is not null)
            {
                await ownedTx.CommitAsync(cancellationToken);
            }

            return Result.Success(activeDevices.Count);
        }
        catch
        {
            if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
            throw;
        }
    }

    private async Task RevokeRefreshTokensForDeviceSqlAsync(
        Guid trustedDeviceId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        await dbContext.Database.ExecuteSqlInterpolatedAsync(
            $"""
            UPDATE identity.refresh_tokens
            SET revoked_at = {nowUtc},
                revoke_reason = 'DEVICE_UNTRUSTED'
            WHERE trusted_device_id = {trustedDeviceId}
              AND revoked_at IS NULL
            """,
            cancellationToken);
    }
}
