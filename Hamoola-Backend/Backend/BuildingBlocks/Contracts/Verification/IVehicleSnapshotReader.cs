namespace Hamoola.BuildingBlocks.Contracts.Verification;

/// <summary>
/// Neutral contract enabling Administration reviewers to inspect historical
/// vehicle verification snapshots and stream immutable snapshot documents
/// without coupling to TransportResources internals.
/// </summary>
public interface IVehicleSnapshotReader
{
    Task<VerificationSnapshotContractDto?> GetSnapshotDetailsAsync(
        Guid snapshotId,
        CancellationToken cancellationToken = default);

    Task<VerificationDocumentStreamContractDto?> OpenSnapshotDocumentStreamAsync(
        Guid snapshotId,
        Guid documentId,
        CancellationToken cancellationToken = default);
}

