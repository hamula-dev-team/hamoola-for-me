namespace Hamoola.BuildingBlocks.Contracts.Verification;

public interface IVehiclePromotionCoordinator
{
    Task<PromotionExecutionResult> PromoteVehicleAsync(
        PromotionExecutionRequest request,
        CancellationToken cancellationToken = default);
}

