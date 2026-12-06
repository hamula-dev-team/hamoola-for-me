namespace Hamoola.BuildingBlocks.Storage;

/// <summary>
/// Cross-module contract providing relative storage paths of permanent files
/// that are currently referenced or retained for audit/historical snapshots.
/// </summary>
public interface IProtectedStoragePathProvider
{
    Task<IReadOnlyCollection<string>> GetProtectedPathsAsync(CancellationToken cancellationToken = default);
}

