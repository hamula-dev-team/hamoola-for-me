namespace Hamoola.BuildingBlocks.Contracts.Verification;

/// <summary>
/// Reopens a DriverLicenseDraft to ActionRequired when Administration rejects a driver license verification case.
/// </summary>
public interface IDriverLicenseActionRequiredCoordinator
{
    Task<DraftReopenExecutionResult> ReopenDriverLicenseDraftAsync(
        DraftReopenExecutionRequest request,
        CancellationToken cancellationToken = default);
}

