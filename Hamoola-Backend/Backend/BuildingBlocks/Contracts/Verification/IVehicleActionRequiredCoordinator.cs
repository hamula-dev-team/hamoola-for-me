namespace Hamoola.BuildingBlocks.Contracts.Verification;

public interface IVehicleActionRequiredCoordinator
{
    Task<DraftReopenExecutionResult> ReopenVehicleDraftAsync(
        DraftReopenExecutionRequest request,
        CancellationToken cancellationToken = default);
}

