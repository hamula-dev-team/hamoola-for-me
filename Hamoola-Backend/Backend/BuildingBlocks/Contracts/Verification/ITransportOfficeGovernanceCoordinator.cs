namespace Hamoola.BuildingBlocks.Contracts.Verification;

public interface ITransportOfficeGovernanceCoordinator
{
    Task<TransportOfficeGovernanceResult> SuspendActivityAsync(
        TransportOfficeActivityGovernanceRequest request,
        CancellationToken cancellationToken = default);

    Task<TransportOfficeGovernanceResult> RevokeActivityAsync(
        TransportOfficeActivityGovernanceRequest request,
        CancellationToken cancellationToken = default);

    Task<TransportOfficeGovernanceResult> ReactivateActivityAsync(
        TransportOfficeActivityGovernanceRequest request,
        CancellationToken cancellationToken = default);

    Task<TransportOfficeGovernanceResult> ResolveFoundationChangeReviewAsync(
        ResolveFoundationChangeReviewRequest request,
        CancellationToken cancellationToken = default);
}

public sealed record TransportOfficeActivityGovernanceRequest(
    Guid UserProfileId,
    string ActivityKind,
    Guid AdminUserId,
    string Reason,
    DateTimeOffset OccurredAtUtc);

public sealed record ResolveFoundationChangeReviewRequest(
    Guid UserProfileId,
    string ActivityKind,
    Guid AdminUserId,
    string ResolutionAction, // AcknowledgeAndKeepActive | RequireLicenseUpdateOrSuspend
    string Reason,
    DateTimeOffset OccurredAtUtc);

public sealed record TransportOfficeGovernanceResult(
    bool Succeeded,
    int StatusCode,
    string? ErrorCode = null,
    string? ErrorMessage = null,
    Guid? ActivityAuthorizationId = null,
    string? NewAuthorizationStatus = null,
    Guid? LastReviewedFoundationSnapshotId = null,
    int? LastReviewedFoundationVersion = null);

