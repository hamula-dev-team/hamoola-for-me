using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence;

internal sealed class IdentityUserAdminRepository(IdentityDbContext dbContext) : IIdentityUserAdminRepository
{
    public async Task<AdminPagedResult<AdminIdentityUserListItemDto>> ListUsersAsync(
        string? search,
        string? role,
        string? globalStatus,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Set<User>().AsNoTracking();

        if (!string.IsNullOrWhiteSpace(role) && IdentityEnumCodec.TryParse<UserRole>(role, out var parsedRole))
        {
            query = query.Where(u => u.PrimaryRole == parsedRole);
        }

        if (!string.IsNullOrWhiteSpace(globalStatus) && IdentityEnumCodec.TryParse<UserGlobalStatus>(globalStatus, out var parsedStatus))
        {
            query = query.Where(u => u.GlobalStatus == parsedStatus);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(u =>
                u.CustomerCode.ToLower().Contains(term) ||
                u.PhoneNumber.Contains(term) ||
                u.FirstName.ToLower().Contains(term) ||
                u.LastName.ToLower().Contains(term));
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var rows = await (
            from u in query
            join pa in dbContext.Set<UserPortalAccount>().AsNoTracking() on u.Id equals pa.UserId into accounts
            from pa in accounts.DefaultIfEmpty()
            orderby u.CreatedAt descending
            select new
            {
                u.Id,
                u.CustomerCode,
                u.FirstName,
                u.SecondName,
                u.ThirdName,
                u.LastName,
                u.CountryCode,
                u.PhoneNumber,
                u.PrimaryRole,
                u.GlobalStatus,
                PortalCode = pa != null ? pa.PortalCode : null,
                AccountStatus = pa != null ? (PortalAccountStatus?)pa.AccountStatus : null,
                VerificationStatus = pa != null ? (AccountVerificationStatus?)pa.VerificationStatus : null,
                u.LastLoginAt,
                u.CreatedAt,
                u.RowVersion
            })
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        var items = rows.Select(r =>
        {
            var isDeleted = r.GlobalStatus == UserGlobalStatus.Deleted;
            return new AdminIdentityUserListItemDto(
                r.Id,
                r.CustomerCode,
                isDeleted ? "DELETED" : $"{r.FirstName} {r.SecondName} {r.ThirdName} {r.LastName}",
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

        return new AdminPagedResult<AdminIdentityUserListItemDto>(items, page, pageSize, totalCount);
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
            user.PrimaryDeviceId,
            user.CreatedAt,
            RowVersionToken.Format(user.RowVersion),
            accountItems);
    }

    public Task<Result> LockUserAsync(Guid userId, uint expectedRowVersion, DateTimeOffset? lockedUntil, DateTimeOffset nowUtc, CancellationToken cancellationToken)
        => MutateUserAsync(userId, expectedRowVersion, user =>
        {
            user.LockAdmin(lockedUntil);
            return Result.Success();
        }, cancellationToken);

    public Task<Result> UnlockUserAsync(Guid userId, uint expectedRowVersion, CancellationToken cancellationToken)
        => MutateUserAsync(userId, expectedRowVersion, user =>
        {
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

    public Task<Result> BanUserAsync(Guid userId, uint expectedRowVersion, CancellationToken cancellationToken)
        => MutateUserAsync(userId, expectedRowVersion, user =>
        {
            user.BanAdmin();
            return Result.Success();
        }, cancellationToken);

    public Task<Result> UnbanUserAsync(Guid userId, uint expectedRowVersion, CancellationToken cancellationToken)
        => MutateUserAsync(userId, expectedRowVersion, user =>
        {
            user.UnbanAdmin();
            return Result.Success();
        }, cancellationToken);

    public async Task<Result> ChangePhoneAsync(Guid userId, uint expectedRowVersion, string countryCode, string phoneNumber, DateTimeOffset nowUtc, CancellationToken cancellationToken)
    {
        var duplicateExists = await dbContext.Set<User>()
            .AsNoTracking()
            .AnyAsync(x => x.Id != userId &&
                           x.CountryCode == countryCode &&
                           x.PhoneNumber == phoneNumber &&
                           x.GlobalStatus != UserGlobalStatus.Deleted, cancellationToken);
        if (duplicateExists)
        {
            return Result.Failure(DomainError.Conflict(IdentityErrors.AdminUsersChangePhoneConflict));
        }

        return await MutateUserAsync(userId, expectedRowVersion, user =>
        {
            if (user.GlobalStatus is UserGlobalStatus.Banned or UserGlobalStatus.Deleted)
            {
                return Result.Failure(DomainError.Conflict(IdentityErrors.AdminUsersChangePhoneBlockedState));
            }
            user.ChangePhoneAdmin(countryCode, phoneNumber);
            return Result.Success();
        }, cancellationToken);
    }

    public Task<Result> UpdatePreferredLanguageAsync(Guid userId, uint expectedRowVersion, string preferredLanguage, CancellationToken cancellationToken)
        => MutateUserAsync(userId, expectedRowVersion, user =>
        {
            user.SetPreferredLanguage(preferredLanguage);
            return Result.Success();
        }, cancellationToken);

    public Task<Result> SuspendPortalAccountAsync(Guid userId, Guid accountId, uint expectedRowVersion, DateTimeOffset nowUtc, CancellationToken cancellationToken)
        => MutatePortalAccountAsync(userId, accountId, expectedRowVersion, (_, account) =>
        {
            account.Suspend();
            return Result.Success();
        }, cancellationToken);

    public Task<Result> UnsuspendPortalAccountAsync(Guid userId, Guid accountId, uint expectedRowVersion, CancellationToken cancellationToken)
        => MutatePortalAccountAsync(userId, accountId, expectedRowVersion, (_, account) =>
        {
            account.Unsuspend();
            return Result.Success();
        }, cancellationToken);

    public Task<Result> RevokePortalAccountAsync(Guid userId, Guid accountId, uint expectedRowVersion, DateTimeOffset nowUtc, CancellationToken cancellationToken)
        => MutatePortalAccountAsync(userId, accountId, expectedRowVersion, (_, account) =>
        {
            account.Revoke();
            return Result.Success();
        }, cancellationToken);

    public Task<Result> RestorePortalAccountAsync(Guid userId, Guid accountId, uint expectedRowVersion, CancellationToken cancellationToken)
        => MutatePortalAccountAsync(userId, accountId, expectedRowVersion, (user, account) =>
        {
            if (user.GlobalStatus == UserGlobalStatus.Deleted)
            {
                return Result.Failure(DomainError.Conflict(IdentityErrors.AdminAccountsRestoreBlockedDeleted));
            }
            account.Restore();
            return Result.Success();
        }, cancellationToken);

    private async Task<Result> MutateUserAsync(Guid userId, uint expectedRowVersion, Func<User, Result> mutate, CancellationToken cancellationToken)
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

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            return Result.Success();
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result.Failure(DomainError.Conflict("Common.Concurrency.Conflict"));
        }
    }

    private async Task<Result> MutatePortalAccountAsync(Guid userId, Guid accountId, uint expectedRowVersion, Func<User, UserPortalAccount, Result> mutate, CancellationToken cancellationToken)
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

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            return Result.Success();
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result.Failure(DomainError.Conflict("Common.Concurrency.Conflict"));
        }
    }
}
