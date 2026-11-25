using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure.Storage;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.Drafts;

public sealed class DocumentReferenceGuardTests
{
    [Fact]
    public async Task HasHistoricalReferencesAsync_WhenNoReferenceExists_ReturnsFalse()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var guard = new DocumentReferenceGuard(dbContext);

        var result = await guard.HasHistoricalReferencesAsync(
            "documents/unreferenced/doc_" + Guid.NewGuid().ToString("N") + ".png");

        Assert.False(result);
    }

    [Fact]
    public async Task HasHistoricalReferencesAsync_WhenReferencedBySnapshotDocument_ReturnsTrue_Per_SC10()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var guard = new DocumentReferenceGuard(dbContext);

        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);
        var docId = Guid.NewGuid();
        var storagePath = "documents/referenced/doc_" + Guid.NewGuid().ToString("N") + ".png";

        var snapshot = new VerificationSnapshot
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SubmissionNumber = 1,
            AccountType = profile.AccountType.ToString(),
            SnapshotDataPayload = "{}",
            SnapshotSha256 = "dummyhash",
            CapturedAtUtc = DateTimeOffset.UtcNow
        };
        dbContext.VerificationSnapshots.Add(snapshot);

        var snapDoc = new VerificationSnapshotDocument
        {
            Id = Guid.NewGuid(),
            SnapshotId = snapshot.Id,
            DocumentId = docId,
            DocumentType = "NationalId",
            FileName = "id.png",
            MimeType = "image/png",
            FileSizeBytes = 1024,
            StoragePath = storagePath,
            Sha256Hash = "dummyhash",
            CapturedAtUtc = DateTimeOffset.UtcNow
        };
        dbContext.VerificationSnapshotDocuments.Add(snapDoc);
        await dbContext.SaveChangesAsync();

        var resultByPath = await guard.HasHistoricalReferencesAsync(storagePath);
        var resultById = await guard.HasHistoricalReferencesByDocumentIdAsync(docId);

        Assert.True(resultByPath);
        Assert.True(resultById);
    }
}
