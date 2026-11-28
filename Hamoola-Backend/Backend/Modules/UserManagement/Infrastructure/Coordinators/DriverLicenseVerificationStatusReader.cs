using Hamoola.BuildingBlocks.Contracts.Verification;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure.Coordinators;

/// <summary>
/// Reads the driver's official Administration-approved driver license verification status from DriverProfile.
/// </summary>
public sealed class DriverLicenseVerificationStatusReader : IDriverLicenseVerificationStatusReader
{
    private readonly UserManagementDbContext _dbContext;

    public DriverLicenseVerificationStatusReader(UserManagementDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<DriverLicenseVerificationStatusResult> GetDriverLicenseVerificationStatusAsync(
        Guid userId,
        Guid userProfileId,
        CancellationToken cancellationToken = default)
    {
        var isApproved = await _dbContext.DriverProfiles
            .AsNoTracking()
            .Where(d => d.UserProfileId == userProfileId)
            .Select(d => d.IsDriverLicenseApproved && d.ApprovedLicenseSnapshotId.HasValue)
            .FirstOrDefaultAsync(cancellationToken);

        return new DriverLicenseVerificationStatusResult(
            IsAvailable: true,
            IsDriverLicenseApproved: isApproved,
            ErrorMessage: null);
    }
}
