using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence;

internal sealed class AuthRepository(IdentityDbContext dbContext) : IAuthRepository
{
    public Task<SetPasswordPersistenceResult> CompleteRegistrationPasswordAsync(
        Guid userId,
        Guid portalAccountId,
        Guid otpId,
        Func<User, string> hashPassword,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
        => CompletePasswordActionAsync(
            OtpPurpose.Registration,
            userId,
            portalAccountId,
            otpId,
            hashPassword,
            nowUtc,
            cancellationToken);

    public Task<SetPasswordPersistenceResult> CompletePasswordResetAsync(
        Guid userId,
        Guid portalAccountId,
        Guid otpId,
        Func<User, string> hashPassword,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
        => CompletePasswordActionAsync(
            OtpPurpose.PasswordReset,
            userId,
            portalAccountId,
            otpId,
            hashPassword,
            nowUtc,
            cancellationToken);

    private async Task<SetPasswordPersistenceResult> CompletePasswordActionAsync(
        OtpPurpose expectedPurpose,
        Guid userId,
        Guid portalAccountId,
        Guid otpId,
        Func<User, string> hashPassword,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        await using var ownedTx = dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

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

            if (otp is null || otp.Purpose != expectedPurpose || !otp.VerifiedAt.HasValue)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return new SetPasswordPersistenceResult(SetPasswordPersistenceStatus.InvalidChallenge);
            }

            if (otp.ConsumedAt.HasValue)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return new SetPasswordPersistenceResult(SetPasswordPersistenceStatus.TokenAlreadyUsed);
            }

            var user = await dbContext.Set<User>()
                .FirstOrDefaultAsync(x => x.Id == userId, cancellationToken);
            var account = await dbContext.Set<UserPortalAccount>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.UserId == userId && x.Id == portalAccountId, cancellationToken);

            if (user is null || account is null || !user.IsPhoneVerified)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return new SetPasswordPersistenceResult(SetPasswordPersistenceStatus.InvalidChallenge);
            }

            if (expectedPurpose == OtpPurpose.Registration && user.HasPassword)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return new SetPasswordPersistenceResult(SetPasswordPersistenceStatus.PasswordAlreadySet);
            }

            if (expectedPurpose == OtpPurpose.PasswordReset &&
                (!user.HasPassword ||
                 user.GlobalStatus != UserGlobalStatus.Active ||
                 account.AccountStatus != PortalAccountStatus.Active))
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return new SetPasswordPersistenceResult(SetPasswordPersistenceStatus.InvalidChallenge);
            }

            var passwordHash = hashPassword(user);
            otp.MarkConsumed(nowUtc);
            user.SetPasswordHash(passwordHash);
            if (expectedPurpose == OtpPurpose.Registration)
            {
                user.RecordSuccessfulLogin(nowUtc);
            }

            await dbContext.SaveChangesAsync(cancellationToken);
            if (ownedTx is not null)
            {
                await ownedTx.CommitAsync(cancellationToken);
            }

            return new SetPasswordPersistenceResult(SetPasswordPersistenceStatus.Completed, user, account);
        }
        catch
        {
            if (ownedTx is not null)
            {
                await ownedTx.RollbackAsync(cancellationToken);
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
                if (ownedTx is not null)
                {
                    await ownedTx.CommitAsync(cancellationToken);
                }
            }
            else if (ownedTx is not null)
            {
                await ownedTx.RollbackAsync(cancellationToken);
            }

            return outcome.Result;
        }
        catch
        {
            if (ownedTx is not null)
            {
                await ownedTx.RollbackAsync(cancellationToken);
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

    public async Task SetPrimaryDeviceIfUnsetAsync(
        Guid userId,
        string deviceId,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty || string.IsNullOrWhiteSpace(deviceId))
        {
            return;
        }

        var trimmed = deviceId.Trim();
        await dbContext.Database.ExecuteSqlInterpolatedAsync(
            $"""
            UPDATE identity.users
            SET primary_device_id = {trimmed}
            WHERE id = {userId}
              AND primary_device_id IS NULL
            """,
            cancellationToken);

        var trackedUser = dbContext.ChangeTracker.Entries<User>()
            .FirstOrDefault(e => e.Entity.Id == userId);
        if (trackedUser is not null)
        {
            await trackedUser.ReloadAsync(cancellationToken);
        }
    }

    public async Task<Result> ChangePasswordAsync(
        Guid userId,
        Func<User, bool> verifyCurrentPassword,
        Func<User, string> hashNewPassword,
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

            if (user is null || user.GlobalStatus != UserGlobalStatus.Active)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.Forbidden(IdentityErrors.AuthMeAccountNotFound));
            }

            if (!verifyCurrentPassword(user))
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.Unauthorized(IdentityErrors.AuthChangePasswordInvalidCurrentPassword));
            }

            user.SetPasswordHash(hashNewPassword(user));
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

    public async Task<Result> AssignPrimaryDeviceAsync(
        Guid userId,
        string deviceId,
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

            if (user is null || user.GlobalStatus != UserGlobalStatus.Active)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.Forbidden(IdentityErrors.AuthMeAccountNotFound));
            }

            if (!verifyCurrentPassword(user))
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return Result.Failure(DomainError.Unauthorized(IdentityErrors.AuthSessionSetPrimaryInvalidCurrentPassword));
            }

            user.AssignPrimaryDevice(deviceId);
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
