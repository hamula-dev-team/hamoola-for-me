using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure.Storage;

/// <summary>
/// Supplies all permanent file paths actively owned or historically retained by UserManagement
/// (ProfileDocuments, VerificationSnapshotDocuments, uncompensated DocumentUploadOperations,
/// and TransportCompany VerificationDocuments).
/// </summary>
public sealed class UserManagementProtectedStoragePathProvider(
    UserManagementDbContext dbContext) : IProtectedStoragePathProvider
{
    public async Task<IReadOnlyCollection<string>> GetProtectedPathsAsync(CancellationToken cancellationToken = default)
    {
        var profilePaths = await dbContext.ProfileDocuments
            .AsNoTracking()
            .Select(d => d.StoragePath)
            .ToListAsync(cancellationToken);

        var snapshotPaths = await dbContext.VerificationSnapshotDocuments
            .AsNoTracking()
            .Select(s => s.StoragePath)
            .ToListAsync(cancellationToken);

        var opPaths = await dbContext.DocumentUploadOperations
            .AsNoTracking()
            .Where(o => o.Status != DocumentUploadStatus.Compensated && o.PermanentRelativePath != null)
            .Select(o => o.PermanentRelativePath!)
            .ToListAsync(cancellationToken);

        var verificationDocPaths = await dbContext.VerificationDocuments
            .AsNoTracking()
            .Select(d => d.StoragePath)
            .ToListAsync(cancellationToken);

        var combined = new List<string>(
            profilePaths.Count + snapshotPaths.Count + opPaths.Count + verificationDocPaths.Count);
        combined.AddRange(profilePaths);
        combined.AddRange(snapshotPaths);
        combined.AddRange(opPaths);
        combined.AddRange(verificationDocPaths);

        return combined;
    }
}

