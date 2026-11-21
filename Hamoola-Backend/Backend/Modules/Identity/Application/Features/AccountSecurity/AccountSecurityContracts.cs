namespace Hamoola.Identity.Application;

public sealed record AccountSecurityDetails(
    Guid UserId,
    string? PhoneNumber,
    bool IsEnabled,
    bool IsLockedOut,
    DateTimeOffset? LockoutEnd,
    int ActiveSessionsCount)
{
    public static implicit operator AccountSecuritySummary(AccountSecurityDetails details) =>
        new(details.UserId, details.PhoneNumber, details.IsEnabled, details.IsLockedOut, details.LockoutEnd, details.ActiveSessionsCount);
}

public sealed record AccountSecuritySummary(
    Guid UserId,
    string? PhoneNumber,
    bool IsEnabled,
    bool IsLockedOut,
    DateTimeOffset? LockoutEnd,
    int ActiveSessionsCount)
{
    public static implicit operator AccountSecurityDetails(AccountSecuritySummary summary) =>
        new(summary.UserId, summary.PhoneNumber, summary.IsEnabled, summary.IsLockedOut, summary.LockoutEnd, summary.ActiveSessionsCount);
}

public sealed record DisableAccountRequest(string? Reason = null);
