using Hamoola.UserManagement.Application.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure.Storage;

public sealed class DocumentReferenceGuard(UserManagementDbContext dbContext) : IDocumentReferenceGuard
{
    public async Task<bool> HasHistoricalReferencesAsync(string storagePath, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(storagePath))
        {
            return false;
        }

        return await dbContext.VerificationSnapshotDocuments
            .AnyAsync(d => d.StoragePath == storagePath, cancellationToken);
    }

    public async Task<bool> HasHistoricalReferencesByDocumentIdAsync(Guid documentId, CancellationToken cancellationToken = default)
    {
        if (documentId == Guid.Empty)
        {
            return false;
        }

        return await dbContext.VerificationSnapshotDocuments
            .AnyAsync(d => d.DocumentId == documentId, cancellationToken);
    }
}

