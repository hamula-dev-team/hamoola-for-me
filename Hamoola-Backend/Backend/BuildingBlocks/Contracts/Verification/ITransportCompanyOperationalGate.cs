namespace Hamoola.BuildingBlocks.Contracts.Verification;

/// <summary>
/// Result of evaluating Gate 3 (Operational Eligibility) for a TransportCompany account.
/// </summary>
public sealed record TransportCompanyOperationalGateResult(
    bool IsEligible,
    int StatusCode,
    string? ErrorCode,
    string? ErrorMessage,
    IReadOnlyList<string> EligibleActivities,
    IReadOnlyList<string> BlockingReasons);

/// <summary>
/// Cross-module contract (Gate 3) used by operational modules to verify that a TransportCompany
/// has active administrative approval and at least one approved activity license temporally valid today in Asia/Aden.
/// </summary>
public interface ITransportCompanyOperationalGate
{
    Task<TransportCompanyOperationalGateResult> EvaluateOperationalGateAsync(
        Guid userId,
        string? requiredActivityKind = null,
        CancellationToken cancellationToken = default);
}

