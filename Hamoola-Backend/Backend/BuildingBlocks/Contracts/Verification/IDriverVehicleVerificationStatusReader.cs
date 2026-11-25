namespace Hamoola.BuildingBlocks.Contracts.Verification;

/// <summary>
/// Reads the driver's vehicle verification approval status from TransportResources without cross-module DB access.
/// </summary>
public interface IDriverVehicleVerificationStatusReader
{
    Task<DriverVehicleVerificationStatusResult> GetDriverVehicleVerificationStatusAsync(
        Guid userId,
        Guid userProfileId,
        CancellationToken cancellationToken = default);
}

public sealed record DriverVehicleVerificationStatusResult(
    bool IsAvailable,
    bool IsVehicleApproved,
    string? ErrorMessage = null,
    bool HasValidOperationalVehicle = false);

