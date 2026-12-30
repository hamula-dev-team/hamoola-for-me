using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence;

internal sealed class IdentityUserAdminRepository(IdentityDbContext dbContext) : IIdentityUserAdminRepository
{
    public async Task<AdminIdentityUsersPageDto> ListUsersAsync(
        string? search,
        string? role,
        string? globalStatus,
        int page,
        int pageSize,
        CancellationToken cancellationToken,
        string? segment = null,
        string? verificationStatus = null)
    {
        var query = dbContext.Set<User>().AsNoTracking();

        if (!string.IsNullOrWhiteSpace(role) && IdentityEnumCodec.TryParse<UserRole>(role, out var parsedRole))
        {
            query = query.Where(u => u.PrimaryRole == parsedRole);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            var phoneTerm = term.Replace(" ", "").Replace("-", "");
            query = query.Where(u =>
                u.CustomerCode.ToLower().Contains(term) ||
                u.PhoneNumber.Contains(phoneTerm) ||
                (u.CountryCode + u.PhoneNumber).ToLower().Contains(phoneTerm) ||
                u.FirstName.ToLower().Contains(term) ||
                u.SecondName.ToLower().Contains(term) ||
                u.ThirdName.ToLower().Contains(term) ||
                u.LastName.ToLower().Contains(term) ||
                (u.FirstName + " " + u.SecondName + " " + u.ThirdName + " " + u.LastName).ToLower().Contains(term));
        }

        var baseQuery = query.Select(u => new
        {
            u,
            pa = dbContext.Set<UserPortalAccount>()
                .AsNoTracking()
                .Where(pa => pa.UserId == u.Id)
                .OrderBy(pa => pa.CreatedAt)
                .FirstOrDefault()
        });

        var countsRow = await baseQuery
            .GroupBy(_ => 1)
            .Select(g => new
            {
                New = g.Count(x =>
                    x.u.GlobalStatus != UserGlobalStatus.Deleted &&
                    x.u.GlobalStatus != UserGlobalStatus.PendingDeletion &&
                    x.u.GlobalStatus != UserGlobalStatus.Locked &&
                    x.u.GlobalStatus != UserGlobalStatus.Banned &&
                    (x.pa == null || x.pa.VerificationStatus != AccountVerificationStatus.Verified)),
                Verified = g.Count(x =>
                    x.u.GlobalStatus != UserGlobalStatus.Deleted &&
                    x.u.GlobalStatus != UserGlobalStatus.PendingDeletion &&
                    x.u.GlobalStatus != UserGlobalStatus.Locked &&
                    x.u.GlobalStatus != UserGlobalStatus.Banned &&
                    x.pa != null &&
                    x.pa.VerificationStatus == AccountVerificationStatus.Verified),
                PendingDeletion = g.Count(x => x.u.GlobalStatus == UserGlobalStatus.PendingDeletion),
                LockedBanned = g.Count(x =>
                    x.u.GlobalStatus == UserGlobalStatus.Locked ||
                    x.u.GlobalStatus == UserGlobalStatus.Banned),
                Archived = g.Count(x => x.u.GlobalStatus == UserGlobalStatus.Deleted)
            })
            .FirstOrDefaultAsync(cancellationToken);

        var segmentCounts = countsRow is null
            ? new AdminIdentitySegmentCountsDto(0, 0, 0, 0, 0)
            : new AdminIdentitySegmentCountsDto(
                countsRow.New,
                countsRow.Verified,
                countsRow.PendingDeletion,
                countsRow.LockedBanned,
                countsRow.Archived);

        var filteredQuery = baseQuery;

        if (!string.IsNullOrWhiteSpace(globalStatus) && IdentityEnumCodec.TryParse<UserGlobalStatus>(globalStatus, out var parsedStatus))
        {
            filteredQuery = filteredQuery.Where(x => x.u.GlobalStatus == parsedStatus);
        }

        if (!string.IsNullOrWhiteSpace(verificationStatus) &&
            !string.Equals(verificationStatus.Trim(), "ALL", StringComparison.OrdinalIgnoreCase) &&
            IdentityEnumCodec.TryParse<AccountVerificationStatus>(verificationStatus, out var parsedVerificationStatus))
        {
            filteredQuery = filteredQuery.Where(x => x.pa != null && x.pa.VerificationStatus == parsedVerificationStatus);
        }

        if (!string.IsNullOrWhiteSpace(segment))
        {
            filteredQuery = segment.Trim() switch
            {
                "deleted" => filteredQuery.Where(x => x.u.GlobalStatus == UserGlobalStatus.Deleted),
                "pendingDeletion" => filteredQuery.Where(x => x.u.GlobalStatus == UserGlobalStatus.PendingDeletion),
                "restricted" => filteredQuery.Where(x =>
                    x.u.GlobalStatus == UserGlobalStatus.Locked ||
                    x.u.GlobalStatus == UserGlobalStatus.Banned),
                "verified" => filteredQuery.Where(x =>
                    x.u.GlobalStatus != UserGlobalStatus.Deleted &&
                    x.u.GlobalStatus != UserGlobalStatus.PendingDeletion &&
                    x.u.GlobalStatus != UserGlobalStatus.Locked &&
                    x.u.GlobalStatus != UserGlobalStatus.Banned &&
                    x.pa != null &&
                    x.pa.VerificationStatus == AccountVerificationStatus.Verified),
                "new" => filteredQuery.Where(x =>
                    x.u.GlobalStatus != UserGlobalStatus.Deleted &&
                    x.u.GlobalStatus != UserGlobalStatus.PendingDeletion &&
                    x.u.GlobalStatus != UserGlobalStatus.Locked &&
                    x.u.GlobalStatus != UserGlobalStatus.Banned &&
                    (x.pa == null || x.pa.VerificationStatus != AccountVerificationStatus.Verified)),
                _ => filteredQuery
            };
        }

        var totalCount = await filteredQuery.CountAsync(cancellationToken);

        var rows = await filteredQuery
            .OrderByDescending(x => x.u.CreatedAt)
            .Select(x => new
            {
                x.u.Id,
                x.u.CustomerCode,
                x.u.FirstName,
                x.u.SecondName,
                x.u.ThirdName,
                x.u.LastName,
                x.u.CountryCode,
                x.u.PhoneNumber,
                x.u.PrimaryRole,
                x.u.GlobalStatus,
                PortalCode = x.pa != null ? x.pa.PortalCode : null,
                AccountStatus = x.pa != null ? (PortalAccountStatus?)x.pa.AccountStatus : null,
                VerificationStatus = x.pa != null ? (AccountVerificationStatus?)x.pa.VerificationStatus : null,
                x.u.LastLoginAt,
                x.u.CreatedAt,
                x.u.RowVersion
            })
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        var items = rows.Select(r =>
        {
            var isDeleted = r.GlobalStatus == UserGlobalStatus.Deleted;
            var fullName = isDeleted
                ? "DELETED"
                : string.Join(" ", new[] { r.FirstName, r.SecondName, r.ThirdName, r.LastName }.Where(p => !string.IsNullOrWhiteSpace(p)));
            return new AdminIdentityUserListItemDto(
                r.Id,
                r.CustomerCode,
                fullName,
                isDeleted ? "***" : r.CountryCode,
                isDeleted ? "********" : r.PhoneNumber,
                IdentityEnumCodec.ToDatabaseValue(r.PrimaryRole),
                IdentityEnumCodec.ToDatabaseValue(r.GlobalStatus),
                r.PortalCode,
                r.AccountStatus.HasValue ? IdentityEnumCodec.ToDatabaseValue(r.AccountStatus.Value) : null,
                r.VerificationStatus.HasValue ? IdentityEnumCodec.ToDatabaseValue(r.VerificationStatus.Value) : null,
                r.LastLoginAt,
                r.CreatedAt,
                RowVersionToken.Format(r.RowVersion));
        }).ToList();

        return new AdminIdentityUsersPageDto(items, page, pageSize, totalCount, segmentCounts);
    }

    public async Task<AdminIdentityUserDetailDto?> GetUserDetailAsync(Guid userId, CancellationToken cancellationToken)
    {
        var user = await dbContext.Set<User>().AsNoTracking().FirstOrDefaultAsync(x => x.Id == userId, cancellationToken);
        if (user is null)
        {
            return null;
        }

        var accounts = await dbContext.Set<UserPortalAccount>()
            .AsNoTracking()
            .Where(x => x.UserId == userId)
            .OrderBy(x => x.CreatedAt)
            .ToListAsync(cancellationToken);

        var isDeleted = user.GlobalStatus == UserGlobalStatus.Deleted;
        var now = DateTimeOffset.UtcNow;

        var trustedDeviceItems = new List<AdminTrustedDeviceItemDto>();
        string? primaryDeviceName = null;

        if (!isDeleted)
        {
            var devices = await dbContext.TrustedDevices
                .AsNoTracking()
                .Where(x => x.UserId == userId)
                .OrderByDescending(x => x.RevokedAt == null)
                .ThenByDescending(x => x.IsPrimary)
                .ThenByDescending(x => x.LastLoginAt)
                .ToListAsync(cancellationToken);

            var activeSessionDeviceIds = (await dbContext.Set<IdentityRefreshToken>()
                .AsNoTracking()
                .Where(x => x.UserId == userId && x.TrustedDeviceId.HasValue && x.RevokedAt == null && x.ExpiresAt > now)
                .Select(x => x.TrustedDeviceId!.Value)
                .Distinct()
                .ToListAsync(cancellationToken))
                .ToHashSet();

            primaryDeviceName = devices
                .FirstOrDefault(x => x.IsPrimary && x.RevokedAt == null && (!x.TrustExpiresAt.HasValue || x.TrustExpiresAt > now))
                ?.DeviceName;

            trustedDeviceItems = devices.Select(d => new AdminTrustedDeviceItemDto(
                d.Id,
                d.DeviceName,
                d.DeviceModel,
                d.OsName,
                d.ClientPlatform,
                d.IsPrimary,
                d.TrustSource,
                d.TrustExpiresAt,
                d.FirstTrustedAt,
                d.LastLoginAt,
                d.LastSeenIp,
                d.RevokedAt,
                d.RevokeReason,
                activeSessionDeviceIds.Contains(d.Id))).ToList();
        }

        var accountItems = accounts.Select(a => new AdminPortalAccountItemDto(
            a.Id,
            a.PortalCode,
            IdentityEnumCodec.ToDatabaseValue(a.AccountType),
            IdentityEnumCodec.ToDatabaseValue(a.VerificationStatus),
            IdentityEnumCodec.ToDatabaseValue(a.AccountStatus),
            a.VerifiedAt,
            a.CreatedAt,
            RowVersionToken.Format(a.RowVersion))).ToList();

        return new AdminIdentityUserDetailDto(
            user.Id,
            user.CustomerCode,
            isDeleted ? "DELETED" : user.FullName,
            isDeleted ? "***" : user.CountryCode,
            isDeleted ? "********" : user.PhoneNumber,
            isDeleted ? null : user.Email,
            IdentityEnumCodec.ToDatabaseValue(user.PrimaryRole),
            IdentityEnumCodec.ToDatabaseValue(user.GlobalStatus),
            user.PreferredLanguage,
            user.FailedLoginAttempts,
            user.LockedUntil,
            user.LastLoginAt,
            primaryDeviceName,
            user.CreatedAt,
            RowVersionToken.Format(user.RowVersion),
            accountItems,
            trustedDeviceItems);
    }

    public Task<Result> LockUserAsync(Guid userId, uint expectedRowVersion, DateTimeOffset? lockedUntil, DateTimeOffset nowUtc, CancellationToken cancellationToken)
        => MutateUserAsync(
            userId,
            expectedRowVersion,
            user =>
            {
                if (user.GlobalStatus is not (UserGlobalStatus.Active or UserGlobalStatus.Locked))
                {
                    return Result.Failure(DomainError.Conflict(IdentityErrors.AdminUsersInvalidStateTransition));
                }
                user.LockAdmin(lockedUntil);
                return Result.Success();
            },
            cancellationToken,
            nowUtc,
            "ADMIN_LOCKED");

    public Task<Result> UnlockUserAsync(Guid userId, uint expectedRowVersion, CancellationToken cancellationToken)
        => MutateUserAsync(userId, expectedRowVersion, user =>
        {
            if (user.GlobalStatus != UserGlobalStatus.Locked)
            {
                return Result.Failure(DomainError.Conflict(IdentityErrors.AdminUsersInvalidStateTransition));
            }
            user.UnlockAdmin();
            return Result.Success();
        }, cancellationToken);

    public Task<Result> ResetLoginLockoutAsync(Guid userId, uint expectedRowVersion, CancellationToken cancellationToken)
        => MutateUserAsync(userId, expectedRowVersion, user =>
        {
            if (user.GlobalStatus != UserGlobalStatus.Active)
            {
                return Result.Failure(DomainError.Conflict(IdentityErrors.AdminUsersResetLockoutInvalidState));
            }
            user.ResetLoginLockout();
            return Result.Success();
        }, cancellationToken);

    public Task<Result> BanUserAsync(Guid userId, uint expectedRowVersion, DateTimeOffset nowUtc, CancellationToken cancellationToken)
        => MutateUserAsync(
            userId,
            expectedRowVersion,
            user =>
            {
                if (user.GlobalStatus is UserGlobalStatus.Deleted or UserGlobalStatus.Banned or UserGlobalStatus.PendingDeletion)
                {
                    return Result.Failure(DomainError.Conflict(IdentityErrors.AdminUsersInvalidStateTransition));
                }
                user.BanAdmin();
                return Result.Success();
            },
            cancellationToken,
            nowUtc,
            "ADMIN_BANNED");

    public Task<Result> UnbanUserAsync(Guid userId, uint expectedRowVersion, CancellationToken cancellationToken)
        => MutateUserAsync(userId, expectedRowVersion, user =>
        {
            if (user.GlobalStatus != UserGlobalStatus.Banned)
            {
                return Result.Failure(DomainError.Conflict(IdentityErrors.AdminUsersInvalidStateTransition));
            }
            user.UnbanAdmin();
            return Result.Success();
        }, cancellationToken);

    public async Task<Result<string>> ChangePhoneAsync(Guid userId, uint expectedRowVersion, string countryCode, string phoneNumber, DateTimeOffset nowUtc, CancellationToken cancellationToken)
    {
        var duplicateExists = await dbContext.Set<User>()
            .AsNoTracking()
            .AnyAsync(x => x.Id != userId &&
                           x.CountryCode == countryCode &&
                           x.PhoneNumber == phoneNumber &&
                           x.GlobalStatus != UserGlobalStatus.Deleted, cancellationToken);
        if (duplicateExists)
        {
            return Result.Failure<string>(DomainError.Conflict(IdentityErrors.AdminUsersChangePhoneConflict));
        }

        string oldPhone = string.Empty;
        var outcome = await MutateUserAsync(userId, expectedRowVersion, user =>
        {
            if (user.GlobalStatus is UserGlobalStatus.Locked or UserGlobalStatus.Banned or UserGlobalStatus.PendingDeletion or UserGlobalStatus.Deleted)
            {
                return Result.Failure(DomainError.Conflict(IdentityErrors.AdminUsersChangePhoneBlockedState));
            }
            oldPhone = $"{user.CountryCode}{user.PhoneNumber}";
            user.ChangePhoneAdmin(countryCode, phoneNumber);
            user.IncrementTokenVersion();
            dbContext.Set<IdentityOutboxMessage>().Add(
                IdentityOutboxMessage.CreatePending(
                    "identity.user.phone_changed",
                    "Portal",
                    "ADMIN_PHONE_CHANGED",
                    user.Id,
                    JsonSerializer.Serialize(new { userId = user.Id, tokenVersion = user.TokenVersion }),
                    nowUtc));
            return Result.Success();
        }, cancellationToken);

        return outcome.IsFailure
            ? Result.Failure<string>(outcome.Error)
            : Result.Success(oldPhone);
    }

    public Task<Result> SuspendPortalAccountAsync(Guid userId, Guid accountId, uint expectedRowVersion, DateTimeOffset nowUtc, CancellationToken cancellationToken)
        => MutatePortalAccountAsync(
            userId,
            accountId,
            expectedRowVersion,
            (user, account) =>
            {
                if (user.GlobalStatus is UserGlobalStatus.Deleted or UserGlobalStatus.PendingDeletion or UserGlobalStatus.Banned
                    || account.AccountStatus != PortalAccountStatus.Active)
                {
                    return Result.Failure(DomainError.Conflict(IdentityErrors.AdminUsersInvalidStateTransition));
                }
                account.Suspend();
                return Result.Success();
            },
            cancellationToken,
            nowUtc,
            "ACTOR_SUSPENDED");

    public Task<Result> UnsuspendPortalAccountAsync(Guid userId, Guid accountId, uint expectedRowVersion, CancellationToken cancellationToken)
        => MutatePortalAccountAsync(userId, accountId, expectedRowVersion, (user, account) =>
        {
            if (user.GlobalStatus is UserGlobalStatus.Deleted or UserGlobalStatus.PendingDeletion or UserGlobalStatus.Banned
                || account.AccountStatus != PortalAccountStatus.Suspended)
            {
                return Result.Failure(DomainError.Conflict(IdentityErrors.AdminUsersInvalidStateTransition));
            }
            account.Unsuspend();
            return Result.Success();
        }, cancellationToken);

    public Task<Result> RevokePortalAccountAsync(Guid userId, Guid accountId, uint expectedRowVersion, DateTimeOffset nowUtc, CancellationToken cancellationToken)
        => MutatePortalAccountAsync(
            userId,
            accountId,
            expectedRowVersion,
            (user, account) =>
            {
                if (user.GlobalStatus is UserGlobalStatus.Deleted or UserGlobalStatus.PendingDeletion
                    || account.AccountStatus == PortalAccountStatus.Revoked)
                {
                    return Result.Failure(DomainError.Conflict(IdentityErrors.AdminUsersInvalidStateTransition));
                }
                account.Revoke();
                return Result.Success();
            },
            cancellationToken,
            nowUtc,
            "ACTOR_REVOKED");

    public Task<Result> RestorePortalAccountAsync(Guid userId, Guid accountId, uint expectedRowVersion, CancellationToken cancellationToken)
        => MutatePortalAccountAsync(userId, accountId, expectedRowVersion, (user, account) =>
        {
            if (user.GlobalStatus == UserGlobalStatus.Deleted)
            {
                return Result.Failure(DomainError.Conflict(IdentityErrors.AdminAccountsRestoreBlockedDeleted));
            }
            if (user.GlobalStatus is UserGlobalStatus.PendingDeletion or UserGlobalStatus.Banned
                || account.AccountStatus != PortalAccountStatus.Revoked)
            {
                return Result.Failure(DomainError.Conflict(IdentityErrors.AdminUsersInvalidStateTransition));
            }
            account.Restore();
            return Result.Success();
        }, cancellationToken);

    private async Task<Result> MutateUserAsync(
        Guid userId,
        uint expectedRowVersion,
        Func<User, Result> mutate,
        CancellationToken cancellationToken,
        DateTimeOffset? revokeTokensAtUtc = null,
        string? revokeReason = null)
    {
        var user = await dbContext.Set<User>().FirstOrDefaultAsync(x => x.Id == userId, cancellationToken);
        if (user is null)
        {
            return Result.Failure(DomainError.NotFound(IdentityErrors.AdminUsersNotFound));
        }

        if (user.RowVersion != expectedRowVersion)
        {
            return Result.Failure(DomainError.Conflict("Common.Concurrency.Conflict"));
        }

        var outcome = mutate(user);
        if (outcome.IsFailure)
        {
            return outcome;
        }

        await using var ownedTx = revokeTokensAtUtc is not null && revokeReason is not null && dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            if (revokeTokensAtUtc is not null && revokeReason is not null)
            {
                var nextVersion = user.IncrementTokenVersion();
                dbContext.Set<IdentityOutboxMessage>().Add(
                    IdentityOutboxMessage.CreatePending(
                        "identity.user.restricted",
                        "Portal",
                        revokeReason,
                        user.Id,
                        JsonSerializer.Serialize(new { userId = user.Id, tokenVersion = nextVersion, reason = revokeReason }),
                        revokeTokensAtUtc.Value));

                await dbContext.Database.ExecuteSqlInterpolatedAsync(
                    $"""
                    UPDATE identity.refresh_tokens
                    SET revoked_at = COALESCE(revoked_at, {revokeTokensAtUtc.Value}),
                        revoke_reason = COALESCE(revoke_reason, {revokeReason})
                    WHERE user_id = {userId}
                      AND revoked_at IS NULL;
                    """,
                    cancellationToken);
            }

            await dbContext.SaveChangesAsync(cancellationToken);
            if (ownedTx is not null) await ownedTx.CommitAsync(cancellationToken);
            return Result.Success();
        }
        catch (DbUpdateConcurrencyException)
        {
            if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
            return Result.Failure(DomainError.Conflict("Common.Concurrency.Conflict"));
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException pgEx)
        {
            if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
            if (pgEx.SqlState == PostgresErrorCodes.UniqueViolation &&
                string.Equals(pgEx.ConstraintName, "uq_users_country_phone", StringComparison.OrdinalIgnoreCase))
            {
                return Result.Failure(DomainError.Conflict(IdentityErrors.AdminUsersChangePhoneConflict));
            }
            if (pgEx.SqlState == PostgresErrorCodes.CheckViolation &&
                string.Equals(pgEx.ConstraintName, "chk_users_phone_number_format", StringComparison.OrdinalIgnoreCase))
            {
                return Result.Failure(DomainError.Validation(IdentityErrors.RegistrationStartInvalidPhone));
            }
            throw;
        }
        catch
        {
            if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
            throw;
        }
    }

    private async Task<Result> MutatePortalAccountAsync(
        Guid userId,
        Guid accountId,
        uint expectedRowVersion,
        Func<User, UserPortalAccount, Result> mutate,
        CancellationToken cancellationToken,
        DateTimeOffset? revokeTokensAtUtc = null,
        string? revokeReason = null)
    {
        var user = await dbContext.Set<User>().AsNoTracking().FirstOrDefaultAsync(x => x.Id == userId, cancellationToken);
        if (user is null)
        {
            return Result.Failure(DomainError.NotFound(IdentityErrors.AdminUsersNotFound));
        }

        var account = await dbContext.Set<UserPortalAccount>().FirstOrDefaultAsync(x => x.Id == accountId && x.UserId == userId, cancellationToken);
        if (account is null)
        {
            return Result.Failure(DomainError.NotFound(IdentityErrors.AdminAccountsNotFound));
        }

        if (account.RowVersion != expectedRowVersion)
        {
            return Result.Failure(DomainError.Conflict("Common.Concurrency.Conflict"));
        }

        var outcome = mutate(user, account);
        if (outcome.IsFailure)
        {
            return outcome;
        }

        await using var ownedTx = revokeTokensAtUtc is not null && revokeReason is not null && dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            if (revokeTokensAtUtc is not null && revokeReason is not null)
            {
                await dbContext.Database.ExecuteSqlInterpolatedAsync(
                    $"""
                    UPDATE identity.refresh_tokens
                    SET revoked_at = COALESCE(revoked_at, {revokeTokensAtUtc.Value}),
                        revoke_reason = COALESCE(revoke_reason, {revokeReason})
                    WHERE portal_account_id = {accountId}
                      AND revoked_at IS NULL;
                    """,
                    cancellationToken);
            }

            await dbContext.SaveChangesAsync(cancellationToken);
            if (ownedTx is not null) await ownedTx.CommitAsync(cancellationToken);
            return Result.Success();
        }
        catch (DbUpdateConcurrencyException)
        {
            if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
            return Result.Failure(DomainError.Conflict("Common.Concurrency.Conflict"));
        }
        catch
        {
            if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
            throw;
        }
    }
}
