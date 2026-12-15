using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence;

internal sealed class AuthRepository(IdentityDbContext dbContext) : IAuthRepository
{
    public async Task<SetPasswordPersistenceResult> CompleteRegistrationPasswordAsync(
        Guid userId,
        Guid portalAccountId,
        Guid otpId,
        Func<User, string> hashPassword,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var ownsTx = dbContext.Database.CurrentTransaction is null;
        var tx = ownsTx
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : dbContext.Database.CurrentTransaction!;

        try
        {
            var otp = await dbContext.Set<OtpVerification>()
                .FromSqlInterpolated(
                    $"""
                    SELECT *
                    FROM identity.otp_verifications
                    WHERE id = {otpId}
                      AND user_id = {userId}
                    FOR UPDATE
                    """)
                .FirstOrDefaultAsync(cancellationToken);

            if (otp is null || otp.Purpose != OtpPurpose.Registration || !otp.VerifiedAt.HasValue)
            {
                if (ownsTx) await tx.RollbackAsync(cancellationToken);
                return new SetPasswordPersistenceResult(SetPasswordPersistenceStatus.InvalidChallenge);
            }

            if (otp.ConsumedAt.HasValue)
            {
                if (ownsTx) await tx.RollbackAsync(cancellationToken);
                return new SetPasswordPersistenceResult(SetPasswordPersistenceStatus.TokenAlreadyUsed);
            }

            var user = await dbContext.Set<User>()
                .FirstOrDefaultAsync(x => x.Id == userId, cancellationToken);
            var account = await dbContext.Set<UserPortalAccount>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.UserId == userId && x.Id == portalAccountId, cancellationToken);

            if (user is null || account is null || !user.IsPhoneVerified)
            {
                if (ownsTx) await tx.RollbackAsync(cancellationToken);
                return new SetPasswordPersistenceResult(SetPasswordPersistenceStatus.InvalidChallenge);
            }

            if (user.HasPassword)
            {
                if (ownsTx) await tx.RollbackAsync(cancellationToken);
                return new SetPasswordPersistenceResult(SetPasswordPersistenceStatus.PasswordAlreadySet);
            }

            var passwordHash = hashPassword(user);
            otp.MarkConsumed(nowUtc);
            user.SetPasswordHash(passwordHash);
            user.RecordSuccessfulLogin(nowUtc);

            await dbContext.SaveChangesAsync(cancellationToken);
            if (ownsTx)
            {
                await tx.CommitAsync(cancellationToken);
            }

            return new SetPasswordPersistenceResult(SetPasswordPersistenceStatus.Completed, user, account);
        }
        catch
        {
            if (ownsTx)
            {
                await tx.RollbackAsync(cancellationToken);
            }
            throw;
        }
    }

    public async Task<Result<T>> ExecuteLoginTransactionAsync<T>(
        string countryCode,
        string phoneNumber,
        Func<User?, UserPortalAccount?, LoginEvaluationOutcome<T>> evaluate,
        CancellationToken cancellationToken)
    {
        var ownsTx = dbContext.Database.CurrentTransaction is null;
        var tx = ownsTx
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : dbContext.Database.CurrentTransaction!;

        try
        {
            var user = await dbContext.Set<User>()
                .FromSqlInterpolated(
                    $"""
                    SELECT *
                    FROM identity.users
                    WHERE country_code = {countryCode}
                      AND phone_number = {phoneNumber}
                    FOR UPDATE
                    """)
                .FirstOrDefaultAsync(cancellationToken);

            var account = user is null
                ? null
                : await dbContext.Set<UserPortalAccount>()
                    .AsNoTracking()
                    .FirstOrDefaultAsync(x => x.UserId == user.Id, cancellationToken);

            var outcome = evaluate(user, account);

            if (outcome.PersistChanges)
            {
                await dbContext.SaveChangesAsync(cancellationToken);
                if (ownsTx)
                {
                    await tx.CommitAsync(cancellationToken);
                }
            }
            else if (ownsTx)
            {
                await tx.RollbackAsync(cancellationToken);
            }

            return outcome.Result;
        }
        catch
        {
            if (ownsTx)
            {
                await tx.RollbackAsync(cancellationToken);
            }
            throw;
        }
    }

    public async Task<(User? User, UserPortalAccount? Account)> FindUserAndAccountReadOnlyAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        var user = await dbContext.Set<User>()
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == userId, cancellationToken);

        var account = user is null
            ? null
            : await dbContext.Set<UserPortalAccount>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.UserId == userId, cancellationToken);

        return (user, account);
    }
}
