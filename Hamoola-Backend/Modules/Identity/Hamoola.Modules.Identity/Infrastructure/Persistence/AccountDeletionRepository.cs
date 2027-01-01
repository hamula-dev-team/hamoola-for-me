using System.Text.Json;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence;

internal sealed class AccountDeletionRepository(IdentityDbContext dbContext) : IAccountDeletionRepository
{
    public async Task<Result> RequestDeletionAsync(
        Guid userId,
        string? userReason,
        Func<User, bool> verifyCurrentPassword,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        await using var ownedTx = dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            var user = await dbContext.Set<User>()
                .FromSqlInterpolated(
                    $"""
                    SELECT *, xmin
                    FROM identity.users
                    WHERE id = {userId}
                    FOR UPDATE
                    """)
                .FirstOrDefaultAsync(cancellationToken);

            if (user is null)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.NotFound(IdentityErrors.AuthMeAccountNotFound));
            }

            if (user.GlobalStatus == UserGlobalStatus.PendingDeletion)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.Conflict(IdentityErrors.AccountDeletionRequestAlreadyPending));
            }

            if (user.GlobalStatus != UserGlobalStatus.Active)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.Forbidden(IdentityErrors.AuthMeAccountBanned));
            }

            if (!verifyCurrentPassword(user))
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.Unauthorized(IdentityErrors.AccountDeletionRequestInvalidCurrentPassword));
            }

            var hasPending = await dbContext.Set<AccountDeletionRequest>()
                .AnyAsync(x => x.UserId == userId && x.Status == AccountDeletionRequestStatus.Pending, cancellationToken);
            if (hasPending)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.Conflict(IdentityErrors.AccountDeletionRequestAlreadyPending));
            }

            var request = AccountDeletionRequest.CreatePending(userId, userReason, nowUtc);
            dbContext.Set<AccountDeletionRequest>().Add(request);
            user.MarkPendingDeletion();
            var nextVersion = user.IncrementTokenVersion();
            dbContext.Set<IdentityOutboxMessage>().Add(
                IdentityOutboxMessage.CreatePending(
                    "identity.account.deletion_requested",
                    "Portal",
                    "ACCOUNT_DELETION_REQUESTED",
                    user.Id,
                    JsonSerializer.Serialize(new { userId = user.Id, tokenVersion = nextVersion }),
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

    public async Task<Result> CancelDeletionAsync(
        Guid userId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        await using var ownedTx = dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            var user = await dbContext.Set<User>()
                .FromSqlInterpolated(
                    $"""
                    SELECT *, xmin
                    FROM identity.users
                    WHERE id = {userId}
                    FOR UPDATE
                    """)
                .FirstOrDefaultAsync(cancellationToken);

            if (user is null)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.NotFound(IdentityErrors.AuthMeAccountNotFound));
            }

            var pendingRequest = await dbContext.Set<AccountDeletionRequest>()
                .FirstOrDefaultAsync(
                    x => x.UserId == userId && x.Status == AccountDeletionRequestStatus.Pending,
                    cancellationToken);

            if (user.GlobalStatus != UserGlobalStatus.PendingDeletion || pendingRequest is null)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.Conflict(IdentityErrors.AccountDeletionCancelNotPending));
            }

            pendingRequest.Cancel(nowUtc);
            user.CancelPendingDeletion();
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
}
