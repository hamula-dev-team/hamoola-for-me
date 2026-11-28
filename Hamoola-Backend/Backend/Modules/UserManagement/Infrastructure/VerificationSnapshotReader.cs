using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Storage;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure;

public sealed class VerificationSnapshotReader : IVerificationSnapshotReader
{
    private readonly UserManagementDbContext _dbContext;
    private readonly IPhysicalStorageEngine _storageEngine;

    public VerificationSnapshotReader(
        UserManagementDbContext dbContext,
        IPhysicalStorageEngine storageEngine)
    {
        _dbContext = dbContext;
        _storageEngine = storageEngine;
    }

    public async Task<VerificationSnapshotContractDto?> GetSnapshotDetailsAsync(
        Guid snapshotId,
        CancellationToken cancellationToken = default)
    {
        var snapshot = await _dbContext.VerificationSnapshots
            .AsNoTracking()
            .Include(s => s.Documents)
            .FirstOrDefaultAsync(s => s.Id == snapshotId, cancellationToken);

        if (snapshot is null)
        {
            return null;
        }

        var docs = snapshot.Documents.Select(d => new VerificationSnapshotDocumentContractDto(
            d.DocumentId,
            d.DocumentType,
            d.FileName,
            d.MimeType,
            d.FileSizeBytes,
            d.Sha256Hash,
            d.ExpiryDate,
            d.CapturedAtUtc)).ToList();

        return new VerificationSnapshotContractDto(
            snapshot.Id,
            snapshot.UserProfileId,
            snapshot.SubmissionNumber,
            snapshot.AccountType,
            snapshot.SnapshotDataPayload,
            snapshot.SnapshotSha256,
            snapshot.CapturedAtUtc,
            docs);
    }

    public async Task<VerificationDocumentStreamContractDto?> OpenSnapshotDocumentStreamAsync(
        Guid snapshotId,
        Guid documentId,
        CancellationToken cancellationToken = default)
    {
        var snapshotDoc = await _dbContext.VerificationSnapshotDocuments
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.SnapshotId == snapshotId && (d.DocumentId == documentId || d.Id == documentId), cancellationToken);

        if (snapshotDoc is null)
        {
            return null;
        }

        var exists = await _storageEngine.FileExistsAsync(snapshotDoc.StoragePath, cancellationToken);
        if (!exists)
        {
            return null;
        }

        var computedSha256 = await _storageEngine.ComputeFileSha256Async(snapshotDoc.StoragePath, cancellationToken);
        if (!string.Equals(computedSha256, snapshotDoc.Sha256Hash, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                $"Cryptographic integrity check failed for document {documentId}. Expected {snapshotDoc.Sha256Hash}, computed {computedSha256}.");
        }

        var stream = await _storageEngine.OpenReadStreamAsync(snapshotDoc.StoragePath, cancellationToken);

        return new VerificationDocumentStreamContractDto(
            snapshotDoc.DocumentId,
            snapshotDoc.FileName,
            snapshotDoc.MimeType,
            snapshotDoc.FileSizeBytes,
            snapshotDoc.Sha256Hash,
            stream);
    }
}

