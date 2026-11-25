using Hamoola.BuildingBlocks.Contracts.Verification;

namespace Hamoola.UserManagement.Infrastructure.Coordinators;

/// <summary>
/// Temporary fail-closed placeholder reader until DriverLicenseDraft is implemented and approved by Administration.
/// Always reports IsAvailable = true and IsDriverLicenseApproved = false so unapproved DriverProfile.DriverLicenseNumber cannot satisfy the guard.
/// </summary>
public sealed class DriverLicenseVerificationStatusReader : IDriverLicenseVerificationStatusReader
{
    public Task<DriverLicenseVerificationStatusResult> GetDriverLicenseVerificationStatusAsync(
        Guid userId,
        Guid userProfileId,
        CancellationToken cancellationToken = default)
    {
        return Task.FromResult(new DriverLicenseVerificationStatusResult(
            IsAvailable: true,
            IsDriverLicenseApproved: false,
            ErrorMessage: null));
    }
}

