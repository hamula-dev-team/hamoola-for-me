namespace Hamoola.TransportResources.Application.Interfaces;

/// <summary>
/// Guards TransportResources physical files against deletion when referenced
/// by historical vehicle verification snapshots.
/// </summary>
public interface IVehicleReferenceGuard
{
    Task<bool> HasHistoricalReferencesAsync(string storagePath, CancellationToken cancellationToken = default);

    Task<bool> HasHistoricalReferencesByDocumentIdAsync(Guid documentId, CancellationToken cancellationToken = default);
}

