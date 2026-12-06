using Hamoola.TransportResources.Application.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.TransportResources.Infrastructure.Storage;

public sealed class VehicleReferenceGuard(TransportResourcesDbContext dbContext) : IVehicleReferenceGuard
{
    public async Task<bool> HasHistoricalReferencesAsync(string storagePath, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(storagePath))
        {
            return false;
        }

        return await dbContext.VehicleSnapshotDocuments
            .AsNoTracking()
            .AnyAsync(d => d.StoragePath == storagePath, cancellationToken);
    }

    public async Task<bool> HasHistoricalReferencesByDocumentIdAsync(Guid documentId, CancellationToken cancellationToken = default)
    {
        if (documentId == Guid.Empty)
        {
            return false;
        }

        return await dbContext.VehicleSnapshotDocuments
            .AsNoTracking()
            .AnyAsync(d => d.DocumentId == documentId, cancellationToken);
    }
}

