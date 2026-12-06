using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure.Coordinators;

public sealed class DriverOperationalEligibilityService : IDriverOperationalEligibilityService
{
    private readonly UserManagementDbContext _dbContext;
    private readonly IDriverVehicleVerificationStatusReader _vehicleReader;
    private readonly TimeProvider _timeProvider;

    public DriverOperationalEligibilityService(
        UserManagementDbContext dbContext,
        IDriverVehicleVerificationStatusReader vehicleReader,
        TimeProvider? timeProvider = null)
    {
        _dbContext = dbContext;
        _vehicleReader = vehicleReader;
        _timeProvider = timeProvider ?? TimeProvider.System;
    }

    public async Task<DriverOperationalEligibilityResult> EvaluateEligibilityAsync(
        Guid userProfileId,
        CancellationToken cancellationToken = default)
    {
        var profile = await _dbContext.UserProfiles
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == userProfileId, cancellationToken);

        if (profile is null)
        {
            return new DriverOperationalEligibilityResult(
                false, false, false, false, false, ["DRIVER_PROFILE_NOT_FOUND"]);
        }

        var todayUtc = DateOnly.FromDateTime(_timeProvider.GetUtcNow().UtcDateTime);
        var blockingReasons = new List<string>();

        bool isVerified = profile.VerificationStatus == "Verified";
        if (!isVerified) blockingReasons.Add("DRIVER_NOT_VERIFIED");

        bool isIdentityApproved = profile.IsIdentityApproved && profile.ApprovedIdentitySnapshotId.HasValue;
        if (!isIdentityApproved) blockingReasons.Add("IDENTITY_NOT_APPROVED");

        var driverProfile = await _dbContext.DriverProfiles
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.UserProfileId == userProfileId, cancellationToken);

        bool isLicenseApproved = driverProfile is not null
            && driverProfile.IsDriverLicenseApproved
            && driverProfile.ApprovedLicenseSnapshotId.HasValue;

        bool isLicenseValid = isLicenseApproved
            && driverProfile!.LicenseExpiryDate.HasValue
            && driverProfile.LicenseExpiryDate.Value >= todayUtc;

        if (!isLicenseApproved)
        {
            blockingReasons.Add("DRIVER_LICENSE_NOT_APPROVED");
        }
        else if (!isLicenseValid)
        {
            blockingReasons.Add("DRIVER_LICENSE_EXPIRED");
        }

        bool hasValidVehicle = false;
        try
        {
            var vehicleStatus = await _vehicleReader.GetDriverVehicleVerificationStatusAsync(
                profile.UserId, profile.Id, cancellationToken);
            hasValidVehicle = vehicleStatus.IsAvailable && vehicleStatus.HasValidOperationalVehicle;
            if (!vehicleStatus.IsAvailable)
            {
                blockingReasons.Add("VEHICLE_STATUS_UNAVAILABLE");
            }
            else if (!hasValidVehicle)
            {
                blockingReasons.Add("NO_APPROVED_VALID_VEHICLE");
            }
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            blockingReasons.Add("VEHICLE_STATUS_UNAVAILABLE");
        }

        bool isEligible = isVerified && isIdentityApproved && isLicenseValid && hasValidVehicle;
        return new DriverOperationalEligibilityResult(
            isEligible,
            isVerified,
            isIdentityApproved,
            isLicenseValid,
            hasValidVehicle,
            blockingReasons);
    }
}

