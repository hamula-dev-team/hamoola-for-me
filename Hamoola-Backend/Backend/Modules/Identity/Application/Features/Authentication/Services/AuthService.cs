using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Governance;
using Hamoola.Identity.Application.DTOs;
using Hamoola.Identity.Application.Interfaces;
using Hamoola.Identity.Infrastructure;
using Microsoft.AspNetCore.Identity;

namespace Hamoola.Identity.Application.Services;

public sealed class AuthService(
    UserManager<ApplicationUser> userManager,
    IIdentityPhoneNumberValidator phoneNumberValidator,
    IIdentityUserOperationLocker userOperationLocker,
    IIdentitySessionStore sessionStore,
    IRefreshTokenOperationTracker refreshTokenOperationTracker,
    IIdentityRoleAssignments roleAssignments,
    IIdentityAccessTokenIssuer accessTokenIssuer,
    TimeProvider timeProvider,
    IAdminAuditGovernanceReader? suspensionAuditReader = null,
    IAdminAuditWriter? adminAuditWriter = null) : IAuthService
{
    public async Task<AuthenticationResult> LoginAsync(
        LoginRequest request,
        CancellationToken cancellationToken)
        => await LoginCoreAsync(request, administrativeLogin: false, cancellationToken);

    public async Task<AuthenticationResult> AdminLoginAsync(
        LoginRequest request,
        CancellationToken cancellationToken)
        => await LoginCoreAsync(request, administrativeLogin: true, cancellationToken);

    private async Task<AuthenticationResult> LoginCoreAsync(
        LoginRequest request,
        bool administrativeLogin,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var phoneNumber = phoneNumberValidator.NormalizePhoneNumber(request.PhoneNumber);
        var user = phoneNumber is null ? null : await userManager.FindByNameAsync(phoneNumber);
        if (user is null)
        {
            return Failed(AuthenticationFailure.InvalidCredentials);
        }

        await using var userLease = await userOperationLocker.AcquireAsync(user.Id, cancellationToken);
        user = await userManager.FindByIdAsync(user.Id.ToString());
        if (user is null || (!user.CanAuthenticate && !user.CanAuthenticateRestricted) || await userManager.IsLockedOutAsync(user))
        {
            return Failed(AuthenticationFailure.InvalidCredentials);
        }

        if (administrativeLogin && user.AccountStatus != AccountStatus.Active)
        {
            return Failed(AuthenticationFailure.InvalidCredentials);
        }

        if (!await userManager.CheckPasswordAsync(user, request.Password))
        {
            await userManager.AccessFailedAsync(user);
            return Failed(AuthenticationFailure.InvalidCredentials);
        }

        await userManager.ResetAccessFailedCountAsync(user);
        await EnsureSecurityStampAsync(user);

        var roles = administrativeLogin ? roleAssignments.GetRoles(user.Id) : [];
        if (administrativeLogin && !roles.Any(IdentityRoleNames.ApprovedRoles.Contains))
        {
            return Failed(AuthenticationFailure.InvalidCredentials);
        }

        await using var lease = await sessionStore.AcquireLockAsync(cancellationToken);
        var now = timeProvider.GetUtcNow();
        await sessionStore.RevokeAllSessionsAsync(user.Id, now, "ReplacedByNewLogin", cancellationToken);

        var session = new IdentitySessionRecord
        {
            SessionId = Guid.NewGuid(),
            UserId = user.Id,
            CreatedAtUtc = now,
            LastActivityAtUtc = now,
            RefreshTokenExpiresAtUtc = now + IdentityTokenOptions.RefreshTokenLifetime,
            IsAdministrativeSession = administrativeLogin
        };
        var refreshToken = CreateRefreshToken(session.SessionId, Guid.NewGuid(), now);
        await sessionStore.CreateSessionAsync(session, cancellationToken);
        await sessionStore.CreateRefreshTokenAsync(refreshToken.Record, cancellationToken);

        return Succeeded(user, session, refreshToken.Value, now, user.CanAuthenticate ? roles : null);
    }

    public async Task<AuthenticationResult> RefreshAsync(
        string refreshToken,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(refreshToken) || refreshToken.Length > 256 || refreshToken.Length < 32)
        {
            return Failed(AuthenticationFailure.InvalidRefreshToken);
        }

        var tokenHash = SHA256.HashData(Encoding.UTF8.GetBytes(refreshToken));
        var refreshOperationKey = Convert.ToHexString(tokenHash);
        if (!refreshTokenOperationTracker.TryBegin(refreshOperationKey))
        {
            return Failed(AuthenticationFailure.RefreshInProgress);
        }

        try
        {
            await using var lease = await sessionStore.AcquireLockAsync(cancellationToken);
            var oldToken = await sessionStore.FindRefreshTokenAsync(tokenHash, cancellationToken);
            if (oldToken is null)
            {
                return Failed(AuthenticationFailure.InvalidRefreshToken);
            }

            var now = timeProvider.GetUtcNow();
            if (oldToken.State == RefreshTokenState.Replaced)
            {
                await RevokeSessionAsync(oldToken.SessionId, now, "RefreshTokenReuse", cancellationToken);
                return Failed(AuthenticationFailure.InvalidRefreshToken);
            }

            var session = await sessionStore.FindSessionAsync(oldToken.SessionId, cancellationToken);
            if (oldToken.State != RefreshTokenState.Active || oldToken.ExpiresAtUtc <= now || session is null ||
                session.RevokedAtUtc is not null || session.RefreshTokenExpiresAtUtc <= now)
            {
                return Failed(AuthenticationFailure.InvalidRefreshToken);
            }

            var user = await userManager.FindByIdAsync(session.UserId.ToString());
            if (user is null || !user.CanAuthenticate)
            {
                await RevokeSessionAsync(session.SessionId, now, "AccountDisabledOrMissing", cancellationToken);
                return Failed(AuthenticationFailure.InvalidRefreshToken);
            }

            var roles = session.IsAdministrativeSession ? roleAssignments.GetRoles(user.Id) : [];
            if (session.IsAdministrativeSession && !roles.Any(IdentityRoleNames.ApprovedRoles.Contains))
            {
                await RevokeSessionAsync(session.SessionId, now, "AdministrativeRoleRemoved", cancellationToken);
                return Failed(AuthenticationFailure.InvalidRefreshToken);
            }

            await EnsureSecurityStampAsync(user);

            var replacement = CreateRefreshToken(session.SessionId, oldToken.TokenFamilyId, now);
            oldToken.State = RefreshTokenState.Replaced;
            oldToken.RotatedAtUtc = now;
            oldToken.ReplacedByTokenId = replacement.Record.TokenId;
            await sessionStore.SaveRefreshTokenAsync(oldToken, cancellationToken);

            session.LastActivityAtUtc = now;
            session.RefreshTokenExpiresAtUtc = replacement.Record.ExpiresAtUtc;
            await sessionStore.SaveSessionAsync(session, cancellationToken);
            await sessionStore.CreateRefreshTokenAsync(replacement.Record, cancellationToken);

            return Succeeded(user, session, replacement.Value, now, roles);
        }
        finally
        {
            refreshTokenOperationTracker.Complete(refreshOperationKey);
        }
    }

    public async Task<bool> RevokeSessionAsync(
        Guid userId,
        Guid sessionId,
        string reason,
        CancellationToken cancellationToken)
    {
        await using var lease = await sessionStore.AcquireLockAsync(cancellationToken);
        var session = await sessionStore.FindSessionAsync(sessionId, cancellationToken);
        if (session is null || session.UserId != userId || session.RevokedAtUtc is not null)
        {
            return false;
        }

        await RevokeSessionAsync(sessionId, timeProvider.GetUtcNow(), reason, cancellationToken);
        return true;
    }

    public async Task<int> RevokeAllSessionsAsync(
        Guid userId,
        string reason,
        CancellationToken cancellationToken)
    {
        await using var lease = await sessionStore.AcquireLockAsync(cancellationToken);
        return await sessionStore.RevokeAllSessionsAsync(userId, timeProvider.GetUtcNow(), reason, cancellationToken);
    }

    public async Task<IdentitySessionView?> GetCurrentSessionAsync(
        Guid userId,
        Guid sessionId,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var session = await sessionStore.FindSessionAsync(sessionId, cancellationToken);
        return session is null || session.UserId != userId || session.RevokedAtUtc is not null
            ? null
            : new IdentitySessionView(
                session.SessionId,
                session.CreatedAtUtc,
                session.LastActivityAtUtc,
                session.RefreshTokenExpiresAtUtc);
    }

    public async Task<IdentityCurrentUserView?> GetCurrentUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var user = await userManager.FindByIdAsync(userId.ToString());
        return user is null
            ? null
            : new IdentityCurrentUserView(
                user.Id,
                user.IsEnabled,
                user.PhoneNumberConfirmed,
                user.AccountStatus,
                user.AccountStatus == AccountStatus.Suspended);
    }

    public async Task<SuspendedAccountStatusView?> GetSuspendedAccountStatusAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null || user.AccountStatus != AccountStatus.Suspended)
        {
            return null;
        }

        var auditInfo = suspensionAuditReader is not null
            ? await suspensionAuditReader.GetLatestSuspensionAsync(userId, cancellationToken)
            : null;

        var reason = auditInfo?.Reason;
        DateTimeOffset? suspendedAtUtc = auditInfo?.SuspendedAtUtc;

        if (string.IsNullOrWhiteSpace(reason))
        {
            var sessions = await sessionStore.FindSessionsForUserAsync(userId, cancellationToken);
            var latestSuspendedSession = sessions
                .Where(s => !string.IsNullOrWhiteSpace(s.RevocationReason) &&
                            s.RevocationReason.StartsWith("Account suspended:", StringComparison.OrdinalIgnoreCase))
                .OrderByDescending(s => s.RevokedAtUtc)
                .FirstOrDefault();

            if (latestSuspendedSession is not null)
            {
                reason = latestSuspendedSession.RevocationReason!["Account suspended:".Length..].Trim();
                suspendedAtUtc ??= latestSuspendedSession.RevokedAtUtc;
            }
        }

        return new SuspendedAccountStatusView(
            user.Id,
            user.AccountStatus,
            string.IsNullOrWhiteSpace(reason) ? "Administrative suspension." : reason,
            suspendedAtUtc,
            "support@hamoola.sa",
            $"SUSP-{user.Id.ToString("N")[..8].ToUpperInvariant()}");
    }

    public async Task<SuspensionAppealSubmissionResult> SubmitSuspensionAppealAsync(
        Guid userId,
        SubmitSuspensionAppealRequest request,
        string ipAddress,
        string correlationId,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (request is null || string.IsNullOrWhiteSpace(request.Message))
        {
            return new SuspensionAppealSubmissionResult(false, 400, "APPEAL_MESSAGE_REQUIRED", "Appeal message is required.");
        }

        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
        {
            return new SuspensionAppealSubmissionResult(false, 404, "USER_NOT_FOUND", "User account was not found.");
        }

        if (user.AccountStatus != AccountStatus.Suspended)
        {
            return new SuspensionAppealSubmissionResult(false, 409, "ACCOUNT_NOT_SUSPENDED", "Suspension appeals can only be submitted for suspended accounts.");
        }

        if (adminAuditWriter is null)
        {
            return new SuspensionAppealSubmissionResult(false, 503, "AUDIT_UNAVAILABLE", "Support appeal logging service is unavailable.");
        }

        var now = timeProvider.GetUtcNow();
        var appealId = Guid.NewGuid();
        var trimmedMessage = request.Message.Trim();
        var metadataJson = JsonSerializer.Serialize(new
        {
            appealReferenceId = appealId,
            accountStatus = nameof(AccountStatus.Suspended),
            contactPhone = string.IsNullOrWhiteSpace(request.ContactPhone) ? null : request.ContactPhone.Trim(),
            correlationId = string.IsNullOrWhiteSpace(correlationId) ? null : correlationId.Trim()
        });

        await adminAuditWriter.WriteAsync(
            new AdminAuditWriteRequest(
                PerformedByUserId: userId,
                PerformedByRole: "SuspendedAccountHolder",
                Action: "SuspendedAccountAppealSubmitted",
                TargetType: "ApplicationUser",
                TargetId: userId.ToString("D"),
                Details: $"Suspension review appeal ({appealId:D}): {trimmedMessage}",
                MetadataJson: metadataJson,
                IpAddress: string.IsNullOrWhiteSpace(ipAddress) ? "internal" : ipAddress,
                Severity: AdminAuditWriteSeverity.Info,
                TimestampUtc: now,
                SharedTransaction: null,
                CorrelationId: correlationId),
            cancellationToken);

        return new SuspensionAppealSubmissionResult(
            true,
            200,
            Appeal: new SuspensionAppealSubmissionView(
                appealId,
                userId,
                now,
                "support@hamoola.sa",
                "Submitted"));
    }

    private async Task EnsureSecurityStampAsync(ApplicationUser user)
    {
        if (!userManager.SupportsUserSecurityStamp)
        {
            throw new InvalidOperationException(
                "The configured identity user store must implement IUserSecurityStampStore<ApplicationUser> so issued JWT access tokens are protected by a security stamp.");
        }

        if (string.IsNullOrWhiteSpace(user.SecurityStamp))
        {
            var stampResult = await userManager.UpdateSecurityStampAsync(user);
            if (!stampResult.Succeeded || string.IsNullOrWhiteSpace(user.SecurityStamp))
            {
                throw new InvalidOperationException(
                    "Failed to establish a valid security stamp for the user; access token issuance cannot proceed without security stamp protection.");
            }
        }
    }

    private AuthenticationResult Succeeded(
        ApplicationUser user,
        IdentitySessionRecord session,
        string refreshToken,
        DateTimeOffset now,
        IReadOnlyCollection<string>? roles = null)
    {
        if (string.IsNullOrWhiteSpace(user.SecurityStamp))
        {
            throw new InvalidOperationException(
                "Cannot issue an access token without a valid user security stamp.");
        }

        var isSuspended = user.AccountStatus == AccountStatus.Suspended;
        var accessToken = accessTokenIssuer.Issue(
            user.Id,
            session.SessionId,
            now,
            isSuspended ? null : roles,
            user.SecurityStamp,
            user.AccountStatus.ToString(),
            isSuspended ? IdentityAccessScopes.RestrictedSuspended : IdentityAccessScopes.Full);
        return new AuthenticationResult(
            true,
            AuthenticationFailure.None,
            new TokenPairResponse(
                accessToken.Value,
                refreshToken,
                "Bearer",
                (int)IdentityTokenOptions.AccessTokenLifetime.TotalSeconds,
                accessToken.ExpiresAtUtc),
            user.Id);
    }

    private (string Value, RefreshTokenRecord Record) CreateRefreshToken(
        Guid sessionId,
        Guid tokenFamilyId,
        DateTimeOffset now)
    {
        var value = Microsoft.AspNetCore.WebUtilities.WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(48));
        var record = new RefreshTokenRecord
        {
            TokenId = Guid.NewGuid(),
            SessionId = sessionId,
            TokenFamilyId = tokenFamilyId,
            TokenHash = SHA256.HashData(Encoding.UTF8.GetBytes(value)),
            IssuedAtUtc = now,
            ExpiresAtUtc = now + IdentityTokenOptions.RefreshTokenLifetime,
            State = RefreshTokenState.Active
        };
        return (value, record);
    }

    private async Task RevokeSessionAsync(Guid sessionId, DateTimeOffset now, string reason, CancellationToken cancellationToken)
    {
        var session = await sessionStore.FindSessionAsync(sessionId, cancellationToken);
        if (session is null)
        {
            return;
        }

        session.RevokedAtUtc ??= now;
        session.RevocationReason ??= reason;
        await sessionStore.SaveSessionAsync(session, cancellationToken);
        var tokens = await sessionStore.FindRefreshTokensAsync(sessionId, cancellationToken);
        foreach (var token in tokens)
        {
            if (token.State is RefreshTokenState.Active or RefreshTokenState.Replaced)
            {
                token.State = RefreshTokenState.Revoked;
                token.RevokedAtUtc = now;
                await sessionStore.SaveRefreshTokenAsync(token, cancellationToken);
            }
        }
    }

    private static AuthenticationResult Failed(AuthenticationFailure failure) =>
        new(false, failure);
}
