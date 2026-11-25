using Hamoola.BuildingBlocks.Contracts.Verification;

namespace Hamoola.TransportResources.Infrastructure;

/// <summary>
/// Temporary placeholder reader until VehicleDraft is implemented in TransportResources.
/// Reports IsAvailable = true and IsVehicleApproved = false so Drivers cannot become Verified by Identity alone.
/// </summary>
public sealed class DriverVehicleVerificationStatusReader : IDriverVehicleVerificationStatusReader
{
    public Task<DriverVehicleVerificationStatusResult> GetDriverVehicleVerificationStatusAsync(
        Guid userId,
        Guid userProfileId,
        CancellationToken cancellationToken = default)
    {
        return Task.FromResult(new DriverVehicleVerificationStatusResult(
            IsAvailable: true,
            IsVehicleApproved: false,
            ErrorMessage: null));
    }
}

