namespace Hamoola.BuildingBlocks.Contracts.Verification;

/// <summary>
/// Coordinates final driver verification across Personal Identity, Driver License, and Vehicle approvals.
/// </summary>
public interface IFinalDriverVerificationCoordinator
{
    Task<FinalDriverVerificationResult> EvaluateAndPromoteDriverAsync(
        FinalDriverVerificationRequest request,
        CancellationToken cancellationToken = default);
}

public sealed record FinalDriverVerificationRequest(
    Guid UserId,
    Guid UserProfileId,
    DateTimeOffset EvaluatedAtUtc);

public sealed record FinalDriverVerificationResult(
    bool Succeeded,
    bool IsDriverVerified,
    bool IsIdentityApproved,
    bool IsDriverLicenseApproved,
    bool IsVehicleApproved,
    bool IsTransientFailure = false,
    int VerifiedVersion = 0,
    string? ErrorMessage = null);

