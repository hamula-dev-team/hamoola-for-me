using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.UserManagement.Infrastructure.Coordinators;

/// <summary>
/// Evaluates the three independent Driver approvals (Personal Identity, Driver License, and Vehicle)
/// and atomically promotes Driver VerificationStatus to Verified (VerifiedVersion = 1) once all three are confirmed.
/// </summary>
public sealed class FinalDriverVerificationCoordinator : IFinalDriverVerificationCoordinator
{
    private readonly UserManagementDbContext _dbContext;
    private readonly IDriverLicenseVerificationStatusReader _licenseStatusReader;
    private readonly IDriverVehicleVerificationStatusReader _vehicleStatusReader;
    private readonly ILogger<FinalDriverVerificationCoordinator> _logger;

    public FinalDriverVerificationCoordinator(
        UserManagementDbContext dbContext,
        IDriverLicenseVerificationStatusReader licenseStatusReader,
        IDriverVehicleVerificationStatusReader vehicleStatusReader,
        ILogger<FinalDriverVerificationCoordinator> logger)
    {
        _dbContext = dbContext;
        _licenseStatusReader = licenseStatusReader;
        _vehicleStatusReader = vehicleStatusReader;
        _logger = logger;
    }

    public async Task<FinalDriverVerificationResult> EvaluateAndPromoteDriverAsync(
        FinalDriverVerificationRequest request,
        CancellationToken cancellationToken = default)
    {
        var profile = await _dbContext.UserProfiles
            .FirstOrDefaultAsync(p => p.Id == request.UserProfileId || p.UserId == request.UserId, cancellationToken);

        if (profile is null)
        {
            return new FinalDriverVerificationResult(
                Succeeded: false,
                IsDriverVerified: false,
                IsIdentityApproved: false,
                IsDriverLicenseApproved: false,
                IsVehicleApproved: false,
                IsTransientFailure: false,
                VerifiedVersion: 0,
                ErrorMessage: $"UserProfile {request.UserProfileId} not found.");
        }

        if (profile.AccountType != UserAccountType.Driver)
        {
            return new FinalDriverVerificationResult(
                Succeeded: false,
                IsDriverVerified: profile.VerificationStatus == "Verified",
                IsIdentityApproved: profile.IsIdentityApproved,
                IsDriverLicenseApproved: false,
                IsVehicleApproved: false,
                IsTransientFailure: false,
                VerifiedVersion: profile.VerifiedVersion,
                ErrorMessage: $"UserProfile {profile.Id} is not a Driver.");
        }

        bool isIdentityApproved = profile.IsIdentityApproved && profile.ApprovedIdentitySnapshotId.HasValue;

        DriverLicenseVerificationStatusResult licenseStatus;
        try
        {
            licenseStatus = await _licenseStatusReader.GetDriverLicenseVerificationStatusAsync(
                profile.UserId,
                profile.Id,
                cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogWarning(ex,
                "Transient error reading driver license verification status for Driver {ProfileId}; keeping Driver status unchanged for retry.",
                profile.Id);

            return new FinalDriverVerificationResult(
                Succeeded: false,
                IsDriverVerified: profile.VerificationStatus == "Verified",
                IsIdentityApproved: isIdentityApproved,
                IsDriverLicenseApproved: false,
                IsVehicleApproved: false,
                IsTransientFailure: true,
                VerifiedVersion: profile.VerifiedVersion,
                ErrorMessage: ex.Message);
        }

        if (!licenseStatus.IsAvailable)
        {
            _logger.LogWarning(
                "Driver license verification status unavailable for Driver {ProfileId}: {Reason}. Retaining current state for retry.",
                profile.Id, licenseStatus.ErrorMessage);

            return new FinalDriverVerificationResult(
                Succeeded: false,
                IsDriverVerified: profile.VerificationStatus == "Verified",
                IsIdentityApproved: isIdentityApproved,
                IsDriverLicenseApproved: false,
                IsVehicleApproved: false,
                IsTransientFailure: true,
                VerifiedVersion: profile.VerifiedVersion,
                ErrorMessage: licenseStatus.ErrorMessage ?? "Driver license verification status is temporarily unavailable.");
        }

        bool isLicenseApproved = licenseStatus.IsDriverLicenseApproved;

        DriverVehicleVerificationStatusResult vehicleStatus;
        try
        {
            vehicleStatus = await _vehicleStatusReader.GetDriverVehicleVerificationStatusAsync(
                profile.UserId,
                profile.Id,
                cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogWarning(ex,
                "Transient error reading vehicle verification status for Driver {ProfileId}; keeping Driver status unchanged for retry.",
                profile.Id);

            return new FinalDriverVerificationResult(
                Succeeded: false,
                IsDriverVerified: profile.VerificationStatus == "Verified",
                IsIdentityApproved: isIdentityApproved,
                IsDriverLicenseApproved: isLicenseApproved,
                IsVehicleApproved: false,
                IsTransientFailure: true,
                VerifiedVersion: profile.VerifiedVersion,
                ErrorMessage: ex.Message);
        }

        if (!vehicleStatus.IsAvailable)
        {
            _logger.LogWarning(
                "Vehicle verification status unavailable for Driver {ProfileId}: {Reason}. Retaining current state for retry.",
                profile.Id, vehicleStatus.ErrorMessage);

            return new FinalDriverVerificationResult(
                Succeeded: false,
                IsDriverVerified: profile.VerificationStatus == "Verified",
                IsIdentityApproved: isIdentityApproved,
                IsDriverLicenseApproved: isLicenseApproved,
                IsVehicleApproved: false,
                IsTransientFailure: true,
                VerifiedVersion: profile.VerifiedVersion,
                ErrorMessage: vehicleStatus.ErrorMessage ?? "Vehicle verification status is temporarily unavailable.");
        }

        if (!isIdentityApproved || !isLicenseApproved || !vehicleStatus.IsVehicleApproved)
        {
            return new FinalDriverVerificationResult(
                Succeeded: true,
                IsDriverVerified: profile.VerificationStatus == "Verified",
                IsIdentityApproved: isIdentityApproved,
                IsDriverLicenseApproved: isLicenseApproved,
                IsVehicleApproved: vehicleStatus.IsVehicleApproved,
                IsTransientFailure: false,
                VerifiedVersion: profile.VerifiedVersion);
        }

        // Idempotency: if already Verified, never increment VerifiedVersion again
        if (profile.VerificationStatus == "Verified")
        {
            return new FinalDriverVerificationResult(
                Succeeded: true,
                IsDriverVerified: true,
                IsIdentityApproved: true,
                IsDriverLicenseApproved: true,
                IsVehicleApproved: true,
                IsTransientFailure: false,
                VerifiedVersion: profile.VerifiedVersion);
        }

        var now = request.EvaluatedAtUtc;
        if (_dbContext.Database.IsRelational())
        {
            var updated = await _dbContext.UserProfiles
                .Where(p => p.Id == profile.Id && p.VerificationStatus != "Verified")
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(p => p.VerificationStatus, "Verified")
                    .SetProperty(p => p.VerifiedVersion, 1)
                    .SetProperty(p => p.ApprovedAtUtc, now)
                    .SetProperty(p => p.UpdatedAtUtc, now), cancellationToken);

            if (updated == 0)
            {
                var currentVersion = await _dbContext.UserProfiles
                    .AsNoTracking()
                    .Where(p => p.Id == profile.Id)
                    .Select(p => p.VerifiedVersion)
                    .FirstOrDefaultAsync(cancellationToken);

                return new FinalDriverVerificationResult(
                    Succeeded: true,
                    IsDriverVerified: true,
                    IsIdentityApproved: true,
                    IsDriverLicenseApproved: true,
                    IsVehicleApproved: true,
                    IsTransientFailure: false,
                    VerifiedVersion: currentVersion);
            }
        }
        else
        {
            profile.VerificationStatus = "Verified";
            profile.VerifiedVersion = 1;
            profile.ApprovedAtUtc = now;
            profile.UpdatedAtUtc = now;
            await _dbContext.SaveChangesAsync(cancellationToken);
        }

        _logger.LogInformation(
            "Driver {ProfileId} achieved final Verified status (VerifiedVersion = 1) after Identity, License, and Vehicle approvals.",
            profile.Id);

        return new FinalDriverVerificationResult(
            Succeeded: true,
            IsDriverVerified: true,
            IsIdentityApproved: true,
            IsDriverLicenseApproved: true,
            IsVehicleApproved: true,
            IsTransientFailure: false,
            VerifiedVersion: 1);
    }
}

