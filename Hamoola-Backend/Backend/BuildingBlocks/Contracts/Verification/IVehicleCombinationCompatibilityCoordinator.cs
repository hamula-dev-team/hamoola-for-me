namespace Hamoola.BuildingBlocks.Contracts.Verification;

public interface IVehicleCombinationCompatibilityCoordinator
{
    Task<VehicleCombinationCompatibilityResult> RecordCompatibilityDecisionAsync(
        VehicleCombinationCompatibilityRequest request,
        CancellationToken cancellationToken = default);
}

public sealed record VehicleCombinationCompatibilityRequest(
    Guid VehicleCombinationId,
    bool IsCompatible,
    Guid ReviewerAdminId,
    string? Notes,
    DateTimeOffset ReviewedAtUtc);

public sealed record VehicleCombinationCompatibilityResult(
    bool Succeeded,
    bool IsCombinationActivated,
    string? ErrorMessage = null);

