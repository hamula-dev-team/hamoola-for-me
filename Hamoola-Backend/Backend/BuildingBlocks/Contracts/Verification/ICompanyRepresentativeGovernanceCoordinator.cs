namespace Hamoola.BuildingBlocks.Contracts.Verification;

public interface ICompanyRepresentativeGovernanceCoordinator
{
    Task<RepresentativeGovernanceResult> SuspendRepresentativeAsync(
        CompanyRepresentativeSuspendRequest request,
        CancellationToken cancellationToken = default);

    Task<RepresentativeGovernanceResult> ReactivateRepresentativeAsync(
        CompanyRepresentativeReactivateRequest request,
        CancellationToken cancellationToken = default);
}

public sealed record CompanyRepresentativeSuspendRequest(
    Guid UserProfileId,
    Guid AdminUserId,
    string ReasonCode,
    string ReasonNotes,
    DateTimeOffset ActionAtUtc);

public sealed record CompanyRepresentativeReactivateRequest(
    Guid UserProfileId,
    Guid AdminUserId,
    string ReasonNotes,
    DateTimeOffset ActionAtUtc);

public sealed record RepresentativeGovernanceResult(
    bool Succeeded,
    int StatusCode,
    string? ErrorCode = null,
    string? ErrorMessage = null,
    Guid? RepresentativeId = null,
    string? NewStatus = null);

