namespace Hamoola.BuildingBlocks.Contracts.Governance;

/// <summary>
/// Centralized coordinator for governing user accounts across the platform.
/// Handles account suspension (invalidating sessions and enforcing restricted access),
/// disabling (full lockout), and reactivation.
/// </summary>
public interface IUserAccountGovernanceCoordinator
{
    Task<UserAccountGovernanceResult> SuspendAccountAsync(
        UserAccountSuspendRequest request,
        CancellationToken cancellationToken = default);

    Task<UserAccountGovernanceResult> DisableAccountAsync(
        UserAccountDisableRequest request,
        CancellationToken cancellationToken = default);

    Task<UserAccountGovernanceResult> ReactivateAccountAsync(
        UserAccountReactivateRequest request,
        CancellationToken cancellationToken = default);
}

public sealed record UserAccountSuspendRequest(
    Guid UserId,
    Guid AdminUserId,
    string Reason,
    DateTimeOffset OccurredAtUtc,
    string PerformedByRole = "Administrator",
    string IpAddress = "internal",
    string CorrelationId = "");

public sealed record UserAccountDisableRequest(
    Guid UserId,
    Guid AdminUserId,
    string Reason,
    DateTimeOffset OccurredAtUtc,
    string PerformedByRole = "Administrator",
    string IpAddress = "internal",
    string CorrelationId = "");

public sealed record UserAccountReactivateRequest(
    Guid UserId,
    Guid AdminUserId,
    string Reason,
    DateTimeOffset OccurredAtUtc,
    string PerformedByRole = "Administrator",
    string IpAddress = "internal",
    string CorrelationId = "");

public sealed record UserAccountGovernanceResult(
    bool Succeeded,
    int StatusCode,
    string? ErrorCode = null,
    string? ErrorMessage = null,
    AccountStatus? NewStatus = null,
    AccountStatus? PreviousStatus = null);

