using System.ComponentModel.DataAnnotations;
using System.Collections.Frozen;

namespace Hamoola.Identity.Application;

public enum RefreshTokenState
{
    Active,
    Replaced,
    Revoked,
    Expired
}

public sealed class IdentitySessionRecord
{
    public Guid SessionId { get; init; }
    public Guid UserId { get; init; }
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset LastActivityAtUtc { get; set; }
    public DateTimeOffset RefreshTokenExpiresAtUtc { get; set; }
    public bool IsAdministrativeSession { get; init; }
    public DateTimeOffset? RevokedAtUtc { get; set; }
    public string? RevocationReason { get; set; }
}

public sealed class RefreshTokenRecord
{
    public Guid TokenId { get; init; }
    public Guid SessionId { get; init; }
    public Guid TokenFamilyId { get; init; }
    public byte[] TokenHash { get; init; } = [];
    public DateTimeOffset IssuedAtUtc { get; init; }
    public DateTimeOffset ExpiresAtUtc { get; init; }
    public RefreshTokenState State { get; set; }
    public Guid? ReplacedByTokenId { get; set; }
    public DateTimeOffset? RotatedAtUtc { get; set; }
    public DateTimeOffset? RevokedAtUtc { get; set; }
}

public interface IIdentitySessionStore
{
    ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken);
    IdentitySessionRecord? FindSession(Guid sessionId);
    RefreshTokenRecord? FindRefreshToken(ReadOnlySpan<byte> tokenHash);
    IReadOnlyList<IdentitySessionRecord> FindSessionsForUser(Guid userId);
    IReadOnlyList<RefreshTokenRecord> FindRefreshTokens(Guid sessionId);
    IReadOnlyList<RefreshTokenRecord> FindRefreshTokenFamily(Guid tokenFamilyId);
    void CreateSession(IdentitySessionRecord session);
    void CreateRefreshToken(RefreshTokenRecord token);
    void SaveSession(IdentitySessionRecord session);
    void SaveRefreshToken(RefreshTokenRecord token);
    int RevokeAllSessions(Guid userId, DateTimeOffset nowUtc, string reason);
    bool IsSessionActive(Guid sessionId, Guid userId, DateTimeOffset nowUtc);
    void RemoveExpired(DateTimeOffset nowUtc);
}

public interface IIdentityUserOperationLocker
{
    ValueTask<IAsyncDisposable> AcquireAsync(Guid userId, CancellationToken cancellationToken);
}

public interface IRefreshTokenOperationTracker
{
    bool TryBegin(string tokenHashKey);
    void Complete(string tokenHashKey);
}

public sealed record IdentityAccessToken(string Value, DateTimeOffset ExpiresAtUtc, string TokenId);

public interface IIdentityAccessTokenIssuer
{
    IdentityAccessToken Issue(
        Guid userId,
        Guid sessionId,
        DateTimeOffset issuedAtUtc,
        IReadOnlyCollection<string>? roles = null);
}

public interface IIdentityRoleAssignments
{
    IReadOnlyList<string> GetRoles(Guid userId);
}

public static class IdentityRoleNames
{
    public const string SuperAdmin = "SuperAdmin";
    public const string Admin = "Admin";
    public const string Support = "Support";
    public const string FinanceAdmin = "FinanceAdmin";
    public const string VerificationReviewer = "VerificationReviewer";
    public const string VerificationReviewerPolicy = "VerificationReviewer";

    public static IReadOnlySet<string> ApprovedRoles { get; } = new[]
    {
        SuperAdmin,
        Admin,
        Support,
        FinanceAdmin,
        VerificationReviewer
    }.ToFrozenSet(StringComparer.Ordinal);
}

public sealed record TokenPairResponse(
    string AccessToken,
    string RefreshToken,
    string TokenType,
    int ExpiresIn,
    DateTimeOffset ExpiresAtUtc);

public enum AuthenticationFailure
{
    None,
    InvalidCredentials,
    InvalidRefreshToken,
    RefreshInProgress,
    AccountDisabled,
    SessionNotFound
}

public sealed record AuthenticationResult(
    bool Succeeded,
    AuthenticationFailure Failure,
    TokenPairResponse? Tokens = null,
    Guid? UserId = null);

public sealed record IdentitySessionView(
    Guid SessionId,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset LastActivityAtUtc,
    DateTimeOffset RefreshTokenExpiresAtUtc);

public sealed record IdentityCurrentUserView(
    Guid UserId,
    bool IsEnabled,
    bool PhoneNumberConfirmed);

public sealed record RefreshTokenRequest(
    [property: Required(ErrorMessage = "Validation_Required")]
    string RefreshToken);
