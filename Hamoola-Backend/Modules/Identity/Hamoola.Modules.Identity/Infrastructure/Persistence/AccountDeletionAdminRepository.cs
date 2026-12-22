using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence;

internal sealed class AccountDeletionAdminRepository(IdentityDbContext dbContext) : IAccountDeletionAdminRepository
{
    public async Task<AdminPagedResult<AdminDeletionRequestItemDto>> ListDeletionRequestsAsync(
        string? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        var baseQuery = dbContext.Set<AccountDeletionRequest>().AsNoTracking();
        if (!string.IsNullOrWhiteSpace(status) && IdentityEnumCodec.TryParse<AccountDeletionRequestStatus>(status, out var parsedStatus))
        {
            baseQuery = baseQuery.Where(x => x.Status == parsedStatus);
        }

        var totalCount = await baseQuery.CountAsync(cancellationToken);

        var rows = await (
            from req in baseQuery
            join u in dbContext.Set<User>().AsNoTracking() on req.UserId equals u.Id
            join pa in dbContext.Set<UserPortalAccount>().AsNoTracking() on u.Id equals pa.UserId into accounts
            from pa in accounts.DefaultIfEmpty()
            orderby req.RequestedAtUtc descending
            select new
            {
                req.Id,
                req.UserId,
                u.CustomerCode,
                u.FirstName,
                u.SecondName,
                u.ThirdName,
                u.LastName,
                u.CountryCode,
                u.PhoneNumber,
                u.GlobalStatus,
                PortalCode = pa != null ? pa.PortalCode : null,
                req.UserReason,
                req.Status,
                req.RequestedAtUtc,
                req.ReviewedByStaffId,
                req.AdminReason,
                req.ReviewedAtUtc,
                req.RowVersion
            })
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        var items = rows.Select(r =>
        {
            var isDeleted = r.GlobalStatus == UserGlobalStatus.Deleted;
            return new AdminDeletionRequestItemDto(
                r.Id,
                r.UserId,
                r.CustomerCode,
                isDeleted ? "DELETED" : $"{r.FirstName} {r.SecondName} {r.ThirdName} {r.LastName}",
                isDeleted ? "***" : r.CountryCode,
                isDeleted ? "********" : r.PhoneNumber,
                r.PortalCode,
                r.UserReason,
                IdentityEnumCodec.ToDatabaseValue(r.Status),
                r.RequestedAtUtc,
                r.ReviewedByStaffId,
                r.AdminReason,
                r.ReviewedAtUtc,
                RowVersionToken.Format(r.RowVersion));
        }).ToList();

        return new AdminPagedResult<AdminDeletionRequestItemDto>(items, page, pageSize, totalCount);
    }

    public async Task<Result> RejectDeletionRequestAsync(
        Guid requestId,
        Guid staffId,
        uint expectedRowVersion,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        await using var ownedTx = dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            var req = await dbContext.Set<AccountDeletionRequest>()
                .FromSqlInterpolated($"SELECT *, xmin FROM identity.account_deletion_requests WHERE id = {requestId} FOR UPDATE")
                .FirstOrDefaultAsync(cancellationToken);

            if (req is null)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.NotFound(IdentityErrors.AdminDeletionNotFound));
            }

            if (req.RowVersion != expectedRowVersion)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.Conflict("Common.Concurrency.Conflict"));
            }

            if (req.Status != AccountDeletionRequestStatus.Pending)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.Conflict(IdentityErrors.AdminDeletionAlreadyReviewed));
            }

            var user = await dbContext.Set<User>().FirstOrDefaultAsync(x => x.Id == req.UserId, cancellationToken);
            if (user is null)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.NotFound(IdentityErrors.AdminUsersNotFound));
            }

            req.Reject(staffId, reason, nowUtc);
            user.CancelPendingDeletion();
            await dbContext.SaveChangesAsync(cancellationToken);

            if (ownedTx is not null) await ownedTx.CommitAsync(cancellationToken);
            return Result.Success();
        }
        catch
        {
            if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
            throw;
        }
    }

    public async Task<Result> ApproveDeletionRequestAsync(
        Guid requestId,
        Guid staffId,
        uint expectedRowVersion,
        string? note,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        await using var ownedTx = dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            var req = await dbContext.Set<AccountDeletionRequest>()
                .FromSqlInterpolated($"SELECT *, xmin FROM identity.account_deletion_requests WHERE id = {requestId} FOR UPDATE")
                .FirstOrDefaultAsync(cancellationToken);

            if (req is null)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.NotFound(IdentityErrors.AdminDeletionNotFound));
            }

            if (req.RowVersion != expectedRowVersion)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.Conflict("Common.Concurrency.Conflict"));
            }

            if (req.Status != AccountDeletionRequestStatus.Pending)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.Conflict(IdentityErrors.AdminDeletionAlreadyReviewed));
            }

            var user = await dbContext.Set<User>().FirstOrDefaultAsync(x => x.Id == req.UserId, cancellationToken);
            if (user is null)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.NotFound(IdentityErrors.AdminUsersNotFound));
            }

            req.Approve(staffId, note, nowUtc);
            user.AnonymizeDeleted();
            await dbContext.SaveChangesAsync(cancellationToken);

            // Revoke active refresh tokens and purge unverified OTPs for the anonymized user.
            await dbContext.Database.ExecuteSqlInterpolatedAsync(
                $"""
                UPDATE identity.refresh_tokens
                SET revoked_at = COALESCE(revoked_at, {nowUtc}),
                    revoke_reason = COALESCE(revoke_reason, 'ACCOUNT_DELETED')
                WHERE user_id = {user.Id}
                  AND revoked_at IS NULL;

                DELETE FROM identity.otp_verifications
                WHERE user_id = {user.Id}
                  AND verified_at IS NULL;
                """,
                cancellationToken);

            if (ownedTx is not null) await ownedTx.CommitAsync(cancellationToken);
            return Result.Success();
        }
        catch
        {
            if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
            throw;
        }
    }
}
