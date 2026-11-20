using System.Security.Cryptography;
using System.Text;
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
    TimeProvider timeProvider) : IAuthService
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
        if (user is null || !user.IsEnabled || await userManager.IsLockedOutAsync(user))
        {
            return Failed(AuthenticationFailure.InvalidCredentials);
        }

        if (!await userManager.CheckPasswordAsync(user, request.Password))
        {
            await userManager.AccessFailedAsync(user);
            return Failed(AuthenticationFailure.InvalidCredentials);
        }

        await userManager.ResetAccessFailedCountAsync(user);
        var roles = administrativeLogin ? roleAssignments.GetRoles(user.Id) : [];
        if (administrativeLogin && !roles.Any(IdentityRoleNames.ApprovedRoles.Contains))
        {
            return Failed(AuthenticationFailure.InvalidCredentials);
        }

        await using var lease = await sessionStore.AcquireLockAsync(cancellationToken);
        var now = timeProvider.GetUtcNow();
        sessionStore.RevokeAllSessions(user.Id, now, "ReplacedByNewLogin");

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
        sessionStore.CreateSession(session);
        sessionStore.CreateRefreshToken(refreshToken.Record);

        return Succeeded(user.Id, session, refreshToken.Value, now, roles);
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
            var oldToken = sessionStore.FindRefreshToken(tokenHash);
            if (oldToken is null)
            {
                return Failed(AuthenticationFailure.InvalidRefreshToken);
            }

            var now = timeProvider.GetUtcNow();
            if (oldToken.State == RefreshTokenState.Replaced)
            {
                RevokeSession(oldToken.SessionId, now, "RefreshTokenReuse");
                return Failed(AuthenticationFailure.InvalidRefreshToken);
            }

            var session = sessionStore.FindSession(oldToken.SessionId);
            if (oldToken.State != RefreshTokenState.Active || oldToken.ExpiresAtUtc <= now || session is null ||
                session.RevokedAtUtc is not null || session.RefreshTokenExpiresAtUtc <= now)
            {
                return Failed(AuthenticationFailure.InvalidRefreshToken);
            }

            var user = await userManager.FindByIdAsync(session.UserId.ToString());
            if (user is null || !user.IsEnabled)
            {
                RevokeSession(session.SessionId, now, "AccountDisabledOrMissing");
                return Failed(AuthenticationFailure.InvalidRefreshToken);
            }

            var roles = session.IsAdministrativeSession ? roleAssignments.GetRoles(user.Id) : [];
            if (session.IsAdministrativeSession && !roles.Any(IdentityRoleNames.ApprovedRoles.Contains))
            {
                RevokeSession(session.SessionId, now, "AdministrativeRoleRemoved");
                return Failed(AuthenticationFailure.InvalidRefreshToken);
            }

            var replacement = CreateRefreshToken(session.SessionId, oldToken.TokenFamilyId, now);
            oldToken.State = RefreshTokenState.Replaced;
            oldToken.RotatedAtUtc = now;
            oldToken.ReplacedByTokenId = replacement.Record.TokenId;
            sessionStore.SaveRefreshToken(oldToken);

            session.LastActivityAtUtc = now;
            session.RefreshTokenExpiresAtUtc = replacement.Record.ExpiresAtUtc;
            sessionStore.SaveSession(session);
            sessionStore.CreateRefreshToken(replacement.Record);

            return Succeeded(user.Id, session, replacement.Value, now, roles);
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
        var session = sessionStore.FindSession(sessionId);
        if (session is null || session.UserId != userId || session.RevokedAtUtc is not null)
        {
            return false;
        }

        RevokeSession(sessionId, timeProvider.GetUtcNow(), reason);
        return true;
    }

    public async Task<int> RevokeAllSessionsAsync(
        Guid userId,
        string reason,
        CancellationToken cancellationToken)
    {
        await using var lease = await sessionStore.AcquireLockAsync(cancellationToken);
        return sessionStore.RevokeAllSessions(userId, timeProvider.GetUtcNow(), reason);
    }

    public async Task<IdentitySessionView?> GetCurrentSessionAsync(
        Guid userId,
        Guid sessionId,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var session = sessionStore.FindSession(sessionId);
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
        return user is null ? null : new IdentityCurrentUserView(user.Id, user.IsEnabled, user.PhoneNumberConfirmed);
    }

    private AuthenticationResult Succeeded(
        Guid userId,
        IdentitySessionRecord session,
        string refreshToken,
        DateTimeOffset now,
        IReadOnlyCollection<string>? roles = null)
    {
        var accessToken = accessTokenIssuer.Issue(userId, session.SessionId, now, roles);
        return new AuthenticationResult(
            true,
            AuthenticationFailure.None,
            new TokenPairResponse(
                accessToken.Value,
                refreshToken,
                "Bearer",
                (int)IdentityTokenOptions.AccessTokenLifetime.TotalSeconds,
                accessToken.ExpiresAtUtc),
            userId);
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

    private void RevokeSession(Guid sessionId, DateTimeOffset now, string reason)
    {
        var session = sessionStore.FindSession(sessionId);
        if (session is null)
        {
            return;
        }

        session.RevokedAtUtc ??= now;
        session.RevocationReason ??= reason;
        sessionStore.SaveSession(session);
        foreach (var token in sessionStore.FindRefreshTokens(sessionId))
        {
            if (token.State is RefreshTokenState.Active or RefreshTokenState.Replaced)
            {
                token.State = RefreshTokenState.Revoked;
                token.RevokedAtUtc = now;
                sessionStore.SaveRefreshToken(token);
            }
        }
    }

    private static AuthenticationResult Failed(AuthenticationFailure failure) =>
        new(false, failure);
}
