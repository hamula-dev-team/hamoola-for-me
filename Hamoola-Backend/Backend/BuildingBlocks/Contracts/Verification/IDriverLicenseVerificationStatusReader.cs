namespace Hamoola.BuildingBlocks.Contracts.Verification;

/// <summary>
/// Reads the driver's official Administration-approved driver license verification status.
/// </summary>
public interface IDriverLicenseVerificationStatusReader
{
    Task<DriverLicenseVerificationStatusResult> GetDriverLicenseVerificationStatusAsync(
        Guid userId,
        Guid userProfileId,
        CancellationToken cancellationToken = default);
}

public sealed record DriverLicenseVerificationStatusResult(
    bool IsAvailable,
    bool IsDriverLicenseApproved,
    string? ErrorMessage = null);

