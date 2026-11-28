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
    Task<IdentitySessionRecord?> FindSessionAsync(Guid sessionId, CancellationToken cancellationToken = default);
    Task<RefreshTokenRecord?> FindRefreshTokenAsync(byte[] tokenHash, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<IdentitySessionRecord>> FindSessionsForUserAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<RefreshTokenRecord>> FindRefreshTokensAsync(Guid sessionId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<RefreshTokenRecord>> FindRefreshTokenFamilyAsync(Guid tokenFamilyId, CancellationToken cancellationToken = default);
    Task CreateSessionAsync(IdentitySessionRecord session, CancellationToken cancellationToken = default);
    Task CreateRefreshTokenAsync(RefreshTokenRecord token, CancellationToken cancellationToken = default);
    Task SaveSessionAsync(IdentitySessionRecord session, CancellationToken cancellationToken = default);
    Task SaveRefreshTokenAsync(RefreshTokenRecord token, CancellationToken cancellationToken = default);
    Task<int> RevokeAllSessionsAsync(Guid userId, DateTimeOffset nowUtc, string reason, CancellationToken cancellationToken = default);
    Task<bool> IsSessionActiveAsync(Guid sessionId, Guid userId, DateTimeOffset nowUtc, CancellationToken cancellationToken = default);
    Task RemoveExpiredAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default);

    IdentitySessionRecord? FindSession(Guid sessionId) => FindSessionAsync(sessionId).GetAwaiter().GetResult();
    RefreshTokenRecord? FindRefreshToken(ReadOnlySpan<byte> tokenHash) => FindRefreshTokenAsync(tokenHash.ToArray()).GetAwaiter().GetResult();
    IReadOnlyList<IdentitySessionRecord> FindSessionsForUser(Guid userId) => FindSessionsForUserAsync(userId).GetAwaiter().GetResult();
    IReadOnlyList<RefreshTokenRecord> FindRefreshTokens(Guid sessionId) => FindRefreshTokensAsync(sessionId).GetAwaiter().GetResult();
    IReadOnlyList<RefreshTokenRecord> FindRefreshTokenFamily(Guid tokenFamilyId) => FindRefreshTokenFamilyAsync(tokenFamilyId).GetAwaiter().GetResult();
    void CreateSession(IdentitySessionRecord session) => CreateSessionAsync(session).GetAwaiter().GetResult();
    void CreateRefreshToken(RefreshTokenRecord token) => CreateRefreshTokenAsync(token).GetAwaiter().GetResult();
    void SaveSession(IdentitySessionRecord session) => SaveSessionAsync(session).GetAwaiter().GetResult();
    void SaveRefreshToken(RefreshTokenRecord token) => SaveRefreshTokenAsync(token).GetAwaiter().GetResult();
    int RevokeAllSessions(Guid userId, DateTimeOffset nowUtc, string reason) => RevokeAllSessionsAsync(userId, nowUtc, reason).GetAwaiter().GetResult();
    bool IsSessionActive(Guid sessionId, Guid userId, DateTimeOffset nowUtc) => IsSessionActiveAsync(sessionId, userId, nowUtc).GetAwaiter().GetResult();
    void RemoveExpired(DateTimeOffset nowUtc) => RemoveExpiredAsync(nowUtc).GetAwaiter().GetResult();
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

public static class IdentityAccessTokenClaims
{
    public const string SecurityStamp = "sstamp";
    public const string AccountStatus = "account_status";
    public const string AccessScope = "access_scope";
}

public static class IdentityAccessScopes
{
    public const string Full = "full";
    public const string RestrictedSuspended = "restricted_suspended";
}

public sealed record IdentityAccessToken(string Value, DateTimeOffset ExpiresAtUtc, string TokenId);

public interface IIdentityAccessTokenIssuer
{
    IdentityAccessToken Issue(
        Guid userId,
        Guid sessionId,
        DateTimeOffset issuedAtUtc,
        IReadOnlyCollection<string>? roles = null,
        string? securityStamp = null,
        string? accountStatus = null,
        string? accessScope = null);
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
    bool PhoneNumberConfirmed,
    Hamoola.BuildingBlocks.Contracts.Governance.AccountStatus AccountStatus = Hamoola.BuildingBlocks.Contracts.Governance.AccountStatus.Active,
    bool IsRestrictedAccess = false);

public sealed record SuspendedAccountStatusView(
    Guid UserId,
    Hamoola.BuildingBlocks.Contracts.Governance.AccountStatus AccountStatus,
    string Reason,
    DateTimeOffset? SuspendedAtUtc,
    string SupportChannel,
    string SupportReference);

public sealed record SubmitSuspensionAppealRequest(
    [Required(ErrorMessage = "Validation_Required")]
    [MaxLength(1500)]
    string Message,
    [MaxLength(32)]
    string? ContactPhone = null);

public sealed record SuspensionAppealSubmissionView(
    Guid AppealReferenceId,
    Guid UserId,
    DateTimeOffset SubmittedAtUtc,
    string SupportChannel,
    string Status);

public sealed record RefreshTokenRequest(
    [Required(ErrorMessage = "Validation_Required")]
    string RefreshToken);
