namespace Hamoola.BuildingBlocks.Contracts.Verification;

/// <summary>
/// Promotes an Administration-approved driver license snapshot into the official DriverProfile.
/// </summary>
public interface IDriverLicensePromotionCoordinator
{
    Task<PromotionExecutionResult> PromoteDriverLicenseAsync(
        PromotionExecutionRequest request,
        CancellationToken cancellationToken = default);
}

