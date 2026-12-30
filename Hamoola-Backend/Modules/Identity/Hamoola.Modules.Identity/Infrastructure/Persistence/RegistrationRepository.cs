using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence;

internal sealed class RegistrationRepository(IdentityDbContext dbContext) : IRegistrationRepository
{
    public Task<Portal?> GetActiveTransactionalPortalAsync(string portalCode, CancellationToken cancellationToken)
    {
        var normalized = portalCode.Trim().ToUpperInvariant();
        return dbContext.Set<Portal>()
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.Code == normalized
                     && x.IsActive
                     && x.PortalCategory == PortalCategory.Transactional
                     && x.AllowedAuthMethod == PortalAuthMethod.Phone,
                cancellationToken);
    }

    public Task<TermsVersion?> GetActiveTermsByIdAsync(Guid termsVersionId, CancellationToken cancellationToken)
        => dbContext.Set<TermsVersion>()
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == termsVersionId && x.IsActive, cancellationToken);

    public Task<User?> FindUserByPhoneAsync(string countryCode, string phoneNumber, CancellationToken cancellationToken)
        => dbContext.Set<User>()
            .FirstOrDefaultAsync(
                x => x.CountryCode == countryCode &&
                     x.PhoneNumber == phoneNumber &&
                     x.GlobalStatus != UserGlobalStatus.Deleted,
                cancellationToken);

    public Task<UserPortalAccount?> GetPortalAccountByUserIdAsync(Guid userId, CancellationToken cancellationToken)
        => dbContext.Set<UserPortalAccount>()
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.UserId == userId, cancellationToken);

    public Task<bool> HasTermsAcceptanceAsync(Guid userId, Guid termsVersionId, CancellationToken cancellationToken)
        => dbContext.Set<UserTermsAcceptance>()
            .AsNoTracking()
            .AnyAsync(x => x.UserId == userId && x.TermsVersionId == termsVersionId, cancellationToken);

    private Task<DateTimeOffset?> GetOtpRateLimitResetAtAsync(
        string countryCode,
        string phoneNumber,
        CancellationToken cancellationToken)
        => dbContext.Set<User>()
            .AsNoTracking()
            .Where(x => x.CountryCode == countryCode
                        && x.PhoneNumber == phoneNumber
                        && x.GlobalStatus != UserGlobalStatus.Deleted)
            .Select(x => x.OtpRateLimitResetAt)
            .FirstOrDefaultAsync(cancellationToken);

    public async Task<OtpVerification?> GetLatestOpenOtpAsync(
        string countryCode,
        string phoneNumber,
        string portalCode,
        OtpPurpose purpose,
        CancellationToken cancellationToken)
    {
        var resetAt = await GetOtpRateLimitResetAtAsync(countryCode, phoneNumber, cancellationToken);

        var query = dbContext.Set<OtpVerification>()
            .AsNoTracking()
            .Where(x => x.CountryCode == countryCode
                        && x.PhoneNumber == phoneNumber
                        && x.PortalCode == portalCode
                        && x.Purpose == purpose
                        && x.VerifiedAt == null);

        if (resetAt.HasValue)
        {
            query = query.Where(x => x.CreatedAt >= resetAt.Value);
        }

        return await query
            .OrderByDescending(x => x.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<int> CountRecentOtpRequestsAsync(
        string countryCode,
        string phoneNumber,
        DateTimeOffset sinceUtc,
        CancellationToken cancellationToken)
    {
        var resetAt = await GetOtpRateLimitResetAtAsync(countryCode, phoneNumber, cancellationToken);
        var effectiveSinceUtc = resetAt.HasValue && resetAt.Value > sinceUtc
            ? resetAt.Value
            : sinceUtc;

        return await dbContext.Set<OtpVerification>()
            .AsNoTracking()
            .CountAsync(
                x => x.CountryCode == countryCode
                     && x.PhoneNumber == phoneNumber
                     && x.CreatedAt >= effectiveSinceUtc,
                cancellationToken);
    }

    public Task<bool> HasActiveUnverifiedOtpAsync(
        string countryCode,
        string phoneNumber,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
        => dbContext.Set<OtpVerification>()
            .AsNoTracking()
            .AnyAsync(
                x => x.CountryCode == countryCode
                     && x.PhoneNumber == phoneNumber
                     && x.VerifiedAt == null
                     && x.ExpiresAt > nowUtc,
                cancellationToken);

    public async Task DeleteUnverifiedOrphanUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        dbContext.ChangeTracker.Clear();
        await dbContext.Set<User>()
            .Where(x => x.Id == userId && !x.IsPhoneVerified && x.PasswordHash == null)
            .ExecuteDeleteAsync(cancellationToken);
    }

    public async Task SaveRegistrationAndOtpAsync(
        User user,
        UserPortalAccount? newAccount,
        UserTermsAcceptance? newAcceptance,
        OtpVerification otp,
        bool isNewUser,
        CancellationToken cancellationToken)
    {
        await using var ownedTx = dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;
        var tx = ownedTx ?? dbContext.Database.CurrentTransaction!;

        try
        {
            if (isNewUser)
            {
                dbContext.Set<User>().Add(user);
            }

            if (newAccount is not null)
            {
                dbContext.Set<UserPortalAccount>().Add(newAccount);
            }

            if (newAcceptance is not null)
            {
                dbContext.Set<UserTermsAcceptance>().Add(newAcceptance);
            }

            dbContext.Set<OtpVerification>().Add(otp);

            await dbContext.SaveChangesAsync(cancellationToken);

            if (ownedTx is not null)
            {
                await ownedTx.CommitAsync(cancellationToken);
            }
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

    public async Task SaveOtpChallengeAsync(OtpVerification otp, CancellationToken cancellationToken)
    {
        dbContext.Set<OtpVerification>().Add(otp);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteOtpChallengeAsync(Guid otpId, CancellationToken cancellationToken)
    {
        await dbContext.Set<OtpVerification>()
            .Where(x => x.Id == otpId)
            .ExecuteDeleteAsync(cancellationToken);
    }

    public async Task<OtpVerificationOutcome> VerifyLatestOtpAtomicAsync(
        string countryCode,
        string phoneNumber,
        string portalCode,
        OtpPurpose purpose,
        string providedCode,
        int maxAttempts,
        DateTimeOffset nowUtc,
        Func<Guid, string, string, bool> verifyHash,
        CancellationToken cancellationToken)
    {
        await using var ownedTx = dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            var purposeDb = IdentityEnumCodec.ToDatabaseValue(purpose);
            var otp = await dbContext.Set<OtpVerification>()
                .FromSqlInterpolated(
                    $"""
                    SELECT *
                    FROM identity.otp_verifications
                    WHERE country_code = {countryCode}
                      AND phone_number = {phoneNumber}
                      AND portal_code = {portalCode}
                      AND purpose = {purposeDb}
                      AND verified_at IS NULL
                    ORDER BY created_at DESC
                    LIMIT 1
                    FOR UPDATE
                    """)
                .FirstOrDefaultAsync(cancellationToken);

            if (otp is null)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return new OtpVerificationOutcome(OtpVerificationStatusCode.NotFound);
            }

            if (otp.ExpiresAt < nowUtc)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return new OtpVerificationOutcome(OtpVerificationStatusCode.Expired);
            }

            if (otp.AttemptCount >= maxAttempts)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return new OtpVerificationOutcome(OtpVerificationStatusCode.MaxAttemptsExceeded);
            }

            if (!verifyHash(otp.Id, providedCode, otp.OtpCodeHash))
            {
                otp.IncrementAttempt();
                await dbContext.SaveChangesAsync(cancellationToken);
                if (ownedTx is not null) await ownedTx.CommitAsync(cancellationToken);

                var remaining = Math.Max(0, maxAttempts - otp.AttemptCount);
                return remaining == 0
                    ? new OtpVerificationOutcome(OtpVerificationStatusCode.MaxAttemptsExceeded)
                    : new OtpVerificationOutcome(OtpVerificationStatusCode.InvalidCode, RemainingAttempts: remaining);
            }

            if (otp.UserId is null)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return new OtpVerificationOutcome(OtpVerificationStatusCode.NotFound);
            }

            var user = await dbContext.Set<User>()
                .FirstOrDefaultAsync(x => x.Id == otp.UserId.Value, cancellationToken);
            var account = await dbContext.Set<UserPortalAccount>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.UserId == otp.UserId.Value, cancellationToken);

            if (user is null || account is null)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return new OtpVerificationOutcome(OtpVerificationStatusCode.NotFound);
            }

            otp.MarkVerified(nowUtc);
            if (!user.IsPhoneVerified)
            {
                user.MarkPhoneVerified(nowUtc);
            }

            await dbContext.SaveChangesAsync(cancellationToken);
            if (ownedTx is not null) await ownedTx.CommitAsync(cancellationToken);

            return new OtpVerificationOutcome(
                OtpVerificationStatusCode.Verified,
                user.Id,
                account.Id,
                otp.Id,
                user.PrimaryRole,
                portalCode);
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
}
