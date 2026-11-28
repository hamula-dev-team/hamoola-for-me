namespace Hamoola.BuildingBlocks.Contracts.Verification;

public interface IDriverOperationalEligibilityService
{
    Task<DriverOperationalEligibilityResult> EvaluateEligibilityAsync(
        Guid userProfileId,
        CancellationToken cancellationToken = default);
}

public sealed record DriverOperationalEligibilityResult(
    bool IsEligible,
    bool IsDriverVerified,
    bool IsIdentityApproved,
    bool IsDriverLicenseValid,
    bool HasAtLeastOneValidVehicle,
    IReadOnlyList<string> BlockingReasons);

