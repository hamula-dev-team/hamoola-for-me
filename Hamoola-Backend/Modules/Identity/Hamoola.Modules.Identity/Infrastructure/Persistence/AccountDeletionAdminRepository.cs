using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence;

internal sealed class AccountDeletionAdminRepository(
    IdentityDbContext dbContext,
    IFileStorageService? fileStorageService = null) : IAccountDeletionAdminRepository
{
    public async Task<AdminDeletionRequestsPageDto> ListDeletionRequestsAsync(
        string? search,
        string? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        var baseQuery =
            from req in dbContext.Set<AccountDeletionRequest>().AsNoTracking()
            join u in dbContext.Set<User>().AsNoTracking() on req.UserId equals u.Id
            select new { req, u };

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            var phoneTerm = term.Replace(" ", "").Replace("-", "");
            baseQuery = baseQuery.Where(x =>
                x.u.CustomerCode.ToLower().Contains(term) ||
                x.u.PhoneNumber.Contains(phoneTerm) ||
                (x.u.CountryCode + x.u.PhoneNumber).ToLower().Contains(phoneTerm) ||
                x.u.FirstName.ToLower().Contains(term) ||
                x.u.SecondName.ToLower().Contains(term) ||
                x.u.ThirdName.ToLower().Contains(term) ||
                x.u.LastName.ToLower().Contains(term) ||
                (x.u.FirstName + " " + x.u.SecondName + " " + x.u.ThirdName + " " + x.u.LastName).ToLower().Contains(term));
        }

        var countsRow = await baseQuery
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Pending = g.Count(x => x.req.Status == AccountDeletionRequestStatus.Pending),
                History = g.Count(x => x.req.Status != AccountDeletionRequestStatus.Pending)
            })
            .FirstOrDefaultAsync(cancellationToken);

        var pendingCount = countsRow?.Pending ?? 0;
        var historyCount = countsRow?.History ?? 0;

        var filteredQuery = baseQuery;
        if (!string.IsNullOrWhiteSpace(status))
        {
            var trimmedStatus = status.Trim();
            if (string.Equals(trimmedStatus, "HISTORY", StringComparison.OrdinalIgnoreCase))
            {
                filteredQuery = filteredQuery.Where(x => x.req.Status != AccountDeletionRequestStatus.Pending);
            }
            else if (IdentityEnumCodec.TryParse<AccountDeletionRequestStatus>(trimmedStatus, out var parsedStatus))
            {
                filteredQuery = filteredQuery.Where(x => x.req.Status == parsedStatus);
            }
        }

        var totalCount = await filteredQuery.CountAsync(cancellationToken);

        var rows = await filteredQuery
            .OrderByDescending(x => x.req.RequestedAtUtc)
            .Select(x => new
            {
                x.req.Id,
                x.req.UserId,
                x.u.CustomerCode,
                x.u.FirstName,
                x.u.SecondName,
                x.u.ThirdName,
                x.u.LastName,
                x.u.CountryCode,
                x.u.PhoneNumber,
                x.u.GlobalStatus,
                PortalCode = dbContext.Set<UserPortalAccount>()
                    .AsNoTracking()
                    .Where(pa => pa.UserId == x.u.Id)
                    .OrderBy(pa => pa.CreatedAt)
                    .Select(pa => pa.PortalCode)
                    .FirstOrDefault(),
                x.req.UserReason,
                x.req.Status,
                x.req.RequestedAtUtc,
                x.req.ReviewedByStaffId,
                x.req.AdminReason,
                x.req.ReviewedAtUtc,
                x.req.RowVersion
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

        return new AdminDeletionRequestsPageDto(items, page, pageSize, totalCount, pendingCount, historyCount);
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
            var loaded = await LoadPendingRequestAndUserForUpdateAsync(requestId, expectedRowVersion, cancellationToken);
            if (loaded.IsFailure)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(loaded.Error);
            }

            var (req, user) = loaded.Value;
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
            var loaded = await LoadPendingRequestAndUserForUpdateAsync(requestId, expectedRowVersion, cancellationToken);
            if (loaded.IsFailure)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(loaded.Error);
            }

            var (req, user) = loaded.Value;

            // Revoke active refresh tokens BEFORE SaveChangesAsync updates users.global_status = 'DELETED',
            // so trg_users_revoke_refresh_tokens does not overwrite revoke_reason with 'ACTOR_SUSPENDED'.
            await dbContext.Database.ExecuteSqlInterpolatedAsync(
                $"""
                UPDATE identity.refresh_tokens
                SET revoked_at = COALESCE(revoked_at, {nowUtc}),
                    revoke_reason = COALESCE(revoke_reason, 'ACCOUNT_DELETED')
                WHERE user_id = {user.Id}
                  AND revoked_at IS NULL;
                """,
                cancellationToken);

            req.Approve(staffId, note, nowUtc);
            user.AnonymizeDeleted();
            await dbContext.SaveChangesAsync(cancellationToken);

            var attachmentStorageKeys = await dbContext.Database
                .SqlQuery<string>($"""
                    SELECT da.file_storage_key AS "Value"
                    FROM documents.attachments da
                    JOIN verification.requests vr ON vr.id = da.request_id
                    WHERE vr.user_id = {user.Id}
                    """)
                .ToListAsync(cancellationToken);

            // Purge unverified OTPs, revoke portal accounts,
            // clean working attachments, and cancel open verification requests.
            await dbContext.Database.ExecuteSqlInterpolatedAsync(
                $"""
                DELETE FROM identity.otp_verifications
                WHERE user_id = {user.Id}
                  AND verified_at IS NULL;

                UPDATE identity.user_portal_accounts
                SET account_status = 'REVOKED',
                    updated_at = {nowUtc}
                WHERE user_id = {user.Id}
                  AND account_status <> 'REVOKED';

                SELECT set_config('hamoola.allow_attachment_cleanup', 'true', true);

                DELETE FROM documents.attachments
                WHERE request_id IN (
                    SELECT id
                    FROM verification.requests
                    WHERE user_id = {user.Id}
                );

                UPDATE verification.requests
                SET status = 'CANCELLED',
                    assigned_staff_id = NULL,
                    assigned_at = NULL,
                    assignment_expires_at = NULL,
                    updated_at = {nowUtc}
                WHERE user_id = {user.Id}
                  AND status IN ('DRAFT', 'SUBMITTED');

                UPDATE profiles.identities
                SET operational_status = 'REVOKED',
                    status_reason = 'ACCOUNT_DELETED',
                    updated_at = {nowUtc}
                WHERE user_id = {user.Id}
                  AND operational_status <> 'REVOKED';
                """,
                cancellationToken);

            if (ownedTx is not null) await ownedTx.CommitAsync(cancellationToken);

            if (fileStorageService is not null && attachmentStorageKeys.Count > 0)
            {
                foreach (var storageKey in attachmentStorageKeys)
                {
                    try
                    {
                        await fileStorageService.DeleteIfExistsAsync(storageKey, cancellationToken);
                    }
                    catch
                    {
                        // Best-effort post-commit physical cleanup; database state is already committed.
                    }
                }
            }

            return Result.Success();
        }
        catch
        {
            if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
            throw;
        }
    }

    private async Task<Result<(AccountDeletionRequest Request, User User)>> LoadPendingRequestAndUserForUpdateAsync(
        Guid requestId,
        uint expectedRowVersion,
        CancellationToken cancellationToken)
    {
        var req = await dbContext.Set<AccountDeletionRequest>()
            .FromSqlInterpolated($"SELECT *, xmin FROM identity.account_deletion_requests WHERE id = {requestId} FOR UPDATE")
            .FirstOrDefaultAsync(cancellationToken);

        if (req is null)
            return Result.Failure<(AccountDeletionRequest, User)>(DomainError.NotFound(IdentityErrors.AdminDeletionNotFound));

        if (req.RowVersion != expectedRowVersion)
            return Result.Failure<(AccountDeletionRequest, User)>(DomainError.Conflict("Common.Concurrency.Conflict"));

        if (req.Status != AccountDeletionRequestStatus.Pending)
            return Result.Failure<(AccountDeletionRequest, User)>(DomainError.Conflict(IdentityErrors.AdminDeletionAlreadyReviewed));

        var user = await dbContext.Set<User>()
            .FromSqlInterpolated($"SELECT *, xmin FROM identity.users WHERE id = {req.UserId} FOR UPDATE")
            .FirstOrDefaultAsync(cancellationToken);

        if (user is null)
            return Result.Failure<(AccountDeletionRequest, User)>(DomainError.NotFound(IdentityErrors.AdminUsersNotFound));

        if (user.GlobalStatus != UserGlobalStatus.PendingDeletion)
            return Result.Failure<(AccountDeletionRequest, User)>(DomainError.Conflict(IdentityErrors.AdminUsersInvalidStateTransition));

        return Result.Success((req, user));
    }
}
