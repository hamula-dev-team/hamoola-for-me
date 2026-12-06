using Hamoola.BuildingBlocks.Storage;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.TransportResources.Infrastructure.Storage;

/// <summary>
/// Supplies all permanent file paths actively owned or historically retained by TransportResources
/// (VehicleDocuments and VehicleSnapshotDocuments).
/// </summary>
public sealed class TransportResourcesProtectedStoragePathProvider(
    TransportResourcesDbContext dbContext) : IProtectedStoragePathProvider
{
    public async Task<IReadOnlyCollection<string>> GetProtectedPathsAsync(CancellationToken cancellationToken = default)
    {
        var vehicleDocPaths = await dbContext.VehicleDocuments
            .AsNoTracking()
            .Select(d => d.StoragePath)
            .ToListAsync(cancellationToken);

        var snapshotDocPaths = await dbContext.VehicleSnapshotDocuments
            .AsNoTracking()
            .Select(s => s.StoragePath)
            .ToListAsync(cancellationToken);

        var combined = new List<string>(vehicleDocPaths.Count + snapshotDocPaths.Count);
        combined.AddRange(vehicleDocPaths);
        combined.AddRange(snapshotDocPaths);

        return combined;
    }
}

