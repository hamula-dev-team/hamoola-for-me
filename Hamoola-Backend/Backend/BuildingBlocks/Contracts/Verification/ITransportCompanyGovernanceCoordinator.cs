namespace Hamoola.BuildingBlocks.Contracts.Verification;

/// <summary>
/// Coordinates governance actions for transport company activity licenses:
/// administrative suspension, unsuspension, and revocation.
/// </summary>
public interface ITransportCompanyGovernanceCoordinator
{
    Task<TransportCompanyGovernanceResult> SuspendActivityLicenseAsync(
        TransportCompanyActivityGovernanceRequest request,
        CancellationToken cancellationToken = default);

    Task<TransportCompanyGovernanceResult> UnsuspendActivityLicenseAsync(
        TransportCompanyActivityGovernanceRequest request,
        CancellationToken cancellationToken = default);

    Task<TransportCompanyGovernanceResult> RevokeActivityLicenseAsync(
        TransportCompanyActivityGovernanceRequest request,
        CancellationToken cancellationToken = default);
}

public sealed record TransportCompanyActivityGovernanceRequest(
    Guid UserProfileId,
    string ActivityKind,
    Guid AdminUserId,
    string Reason,
    DateTimeOffset OccurredAtUtc);

public sealed record TransportCompanyGovernanceResult(
    bool Succeeded,
    int StatusCode,
    string? ErrorCode = null,
    string? ErrorMessage = null,
    Guid? LicenseId = null,
    string? NewAuthorizationStatus = null);

