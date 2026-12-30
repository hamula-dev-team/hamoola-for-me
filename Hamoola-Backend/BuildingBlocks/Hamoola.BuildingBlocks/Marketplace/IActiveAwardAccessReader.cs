namespace Hamoola.BuildingBlocks.Marketplace;

/// <summary>
/// Read-only cross-module contract allowing <c>TransportRequests</c> to verify whether a caller
/// holds an active, escrow-funded award on a load before disclosing private <c>SupportingDocument</c> files.
/// </summary>
public interface IActiveAwardAccessReader
{
    Task<bool> HasFundedAwardAccessAsync(
        Guid loadId,
        Guid providerAccountId,
        CancellationToken ct = default);
}
