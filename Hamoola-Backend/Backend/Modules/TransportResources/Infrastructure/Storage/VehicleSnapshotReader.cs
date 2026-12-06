using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Storage;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.TransportResources.Infrastructure.Storage;

/// <summary>
/// Reads immutable historical vehicle verification snapshots and verifies
/// physical file SHA-256 integrity before streaming to Administration reviewers.
/// </summary>
public sealed class VehicleSnapshotReader(
    TransportResourcesDbContext dbContext,
    IPhysicalStorageEngine storageEngine) : IVehicleSnapshotReader
{
    public async Task<VerificationSnapshotContractDto?> GetSnapshotDetailsAsync(
        Guid snapshotId,
        CancellationToken cancellationToken = default)
    {
        var snapshot = await dbContext.VehicleVerificationSnapshots
            .AsNoTracking()
            .Include(s => s.Documents)
            .FirstOrDefaultAsync(s => s.Id == snapshotId, cancellationToken);

        if (snapshot is null)
        {
            return null;
        }

        var docs = snapshot.Documents
            .OrderBy(d => d.DocumentType)
            .Select(d => new VerificationSnapshotDocumentContractDto(
                d.DocumentId,
                d.DocumentType,
                d.FileName,
                d.MimeType,
                d.FileSizeBytes,
                d.Sha256Hash,
                null,
                d.CapturedAtUtc))
            .ToList();

        return new VerificationSnapshotContractDto(
            snapshot.Id,
            snapshot.OwnerUserProfileId,
            snapshot.SubmissionNumber,
            "Driver",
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
        var snapshotDoc = await dbContext.VehicleSnapshotDocuments
            .AsNoTracking()
            .FirstOrDefaultAsync(
                d => d.SnapshotId == snapshotId && (d.DocumentId == documentId || d.Id == documentId),
                cancellationToken);

        if (snapshotDoc is null)
        {
            return null;
        }

        if (!await storageEngine.FileExistsAsync(snapshotDoc.StoragePath, cancellationToken))
        {
            return null;
        }

        var computedSha256 = await storageEngine.ComputeFileSha256Async(snapshotDoc.StoragePath, cancellationToken);
        if (!string.Equals(computedSha256, snapshotDoc.Sha256Hash, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                $"Cryptographic integrity check failed for vehicle snapshot document {documentId}. Expected {snapshotDoc.Sha256Hash}, computed {computedSha256}.");
        }

        var stream = await storageEngine.OpenReadStreamAsync(snapshotDoc.StoragePath, cancellationToken);

        return new VerificationDocumentStreamContractDto(
            snapshotDoc.DocumentId,
            snapshotDoc.FileName,
            snapshotDoc.MimeType,
            snapshotDoc.FileSizeBytes,
            snapshotDoc.Sha256Hash,
            stream);
    }
}

