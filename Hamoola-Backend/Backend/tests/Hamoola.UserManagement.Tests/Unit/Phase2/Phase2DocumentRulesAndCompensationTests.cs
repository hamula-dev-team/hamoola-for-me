using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure.Drafts;
using Hamoola.UserManagement.Infrastructure.Storage;
using Hamoola.UserManagement.Tests.Unit.Drafts;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.Phase2;

[Collection("DocumentUploadRecovery")]
public sealed class Phase2DocumentRulesAndCompensationTests : IDisposable
{
    private readonly TestStorageFixture _storageFixture = new();

    public void Dispose()
    {
        _storageFixture.Dispose();
    }

    private static byte[] ValidJpegBytes(int size = 1024)
    {
        var bytes = new byte[Math.Max(size, 4)];
        bytes[0] = 0xFF;
        bytes[1] = 0xD8;
        bytes[2] = 0xFF;
        bytes[3] = 0xE0;
        return bytes;
    }

    private DocumentUploadCoordinator CreateCoordinator(
        Hamoola.UserManagement.Infrastructure.UserManagementDbContext dbContext,
        IPhysicalStorageEngine? storageEngine = null)
    {
        return new DocumentUploadCoordinator(
            dbContext,
            storageEngine ?? _storageFixture.StorageEngine,
            new DocumentReferenceGuard(dbContext),
            TimeProvider.System,
            NullLogger<DocumentUploadCoordinator>.Instance);
    }

    [Theory]
    [InlineData("PersonalPhoto", "self.jpg", "image/jpeg", true)]
    [InlineData("IdentityFront", "front.jpeg", "image/jpeg", true)]
    [InlineData("IdentityBack", "back.png", "image/png", false)]
    [InlineData("IdentitySelfie", "selfie.png", "image/png", false)]
    public async Task IdentityImages_ShouldAcceptJpgJpegAndPng(
        string documentType,
        string fileName,
        string contentType,
        bool isJpeg)
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db);
        var coordinator = CreateCoordinator(db);

        await using var stream = new MemoryStream(isJpeg ? ValidJpegBytes() : TestStorageFixture.ValidPngBytes());
        var result = await coordinator.ExecuteUploadAsync(
            profile, null, "DraftUpload", documentType, fileName, contentType, stream, null, null);

        Assert.True(result.Succeeded);
        Assert.Equal("Uploaded", result.Value.Document.DocumentStatus);
        Assert.Equal(DocumentUploadStatus.Completed, result.Value.Operation.Status);
    }

    [Theory]
    [InlineData("PersonalPhoto")]
    [InlineData("IdentityFront")]
    [InlineData("IdentityBack")]
    [InlineData("IdentitySelfie")]
    public async Task IdentityImages_ShouldRejectPdf_WhileGlobalOptionsKeepPdfAllowed(string documentType)
    {
        Assert.Contains(".pdf", _storageFixture.Options.AllowedExtensions, StringComparer.OrdinalIgnoreCase);

        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db);
        var coordinator = CreateCoordinator(db);

        await using var stream = new MemoryStream(TestStorageFixture.ValidPdfBytes());
        var result = await coordinator.ExecuteUploadAsync(
            profile, null, "DraftUpload", documentType, "doc.pdf", "application/pdf", stream, null, null);

        Assert.False(result.Succeeded);
        Assert.Equal(400, result.StatusCode);

        var op = await db.DocumentUploadOperations.AsNoTracking()
            .FirstAsync(o => o.UserProfileId == profile.Id && o.DocumentType == documentType);
        Assert.Equal(DocumentUploadStatus.Compensated, op.Status);
        Assert.Equal("STAGING_VALIDATION_FAILED", op.FailureReason);
    }

    [Theory]
    [InlineData("PersonalPhoto", "fake.jpg", "image/jpeg")]
    [InlineData("IdentityFront", "fake.png", "image/png")]
    [InlineData("IdentityBack", "anim.gif", "image/gif")]
    public async Task IdentityImages_ShouldRejectSpoofedPdfContentAndUnsupportedExtensions(
        string documentType,
        string fileName,
        string contentType)
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db);
        var coordinator = CreateCoordinator(db);

        await using var stream = new MemoryStream(TestStorageFixture.ValidPdfBytes());
        var result = await coordinator.ExecuteUploadAsync(
            profile, null, "DraftUpload", documentType, fileName, contentType, stream, null, null);

        Assert.False(result.Succeeded);
        Assert.Equal(400, result.StatusCode);
    }

    [Theory]
    [InlineData("CommercialRegistryPdf")]
    [InlineData("TaxCard")]
    [InlineData("TransportAuthorityLicensePdf")]
    public async Task NonIdentityDocuments_ShouldContinueAcceptingPdf(string documentType)
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.IndividualMerchant);
        var coordinator = CreateCoordinator(db);

        await using var stream = new MemoryStream(TestStorageFixture.ValidPdfBytes());
        var result = await coordinator.ExecuteUploadAsync(
            profile, null, "DraftUpload", documentType, "document.pdf", "application/pdf", stream, null, null);

        Assert.True(result.Succeeded);
        Assert.Equal(".pdf", result.Value.Operation.VerifiedExtension);
        Assert.Equal("application/pdf", result.Value.Document.MimeType);
    }

    [Theory]
    [InlineData("Uploaded", null)]
    [InlineData("Rejected", "Blurry image")]
    [InlineData("Rejected", null)] // Proves RejectionReason is NOT used to infer status
    [InlineData("Uploaded", "Stale note")] // Proves Uploaded with non-null RejectionReason still restores Uploaded
    public async Task Compensation_AfterRestartOrMissingTempFile_RestoresExactReplacedDocumentPreviousStatus_WithoutDecrementingEditVersion(
        string originalStatus,
        string? originalRejectionReason)
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db);
        var draft = new UserProfileDraft
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            FullName = profile.FullName,
            DraftStatus = "Draft",
            EditVersion = 3,
            LastActivityAtUtc = DateTimeOffset.UtcNow,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        db.UserProfileDrafts.Add(draft);

        var oldDoc = new ProfileDocument
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            DocumentType = "IdentityFront",
            FileName = "old.png",
            MimeType = "image/png",
            FileSizeBytes = 1024,
            StoragePath = "individual/2026/11/old.png",
            Sha256Hash = "oldhash",
            DocumentStatus = "Superseded",
            RejectionReason = originalRejectionReason,
            CreatedAtUtc = DateTimeOffset.UtcNow.AddDays(-1),
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        var newDocId = Guid.NewGuid();
        var newDoc = new ProfileDocument
        {
            Id = newDocId,
            UserProfileId = profile.Id,
            DocumentType = "IdentityFront",
            FileName = "new.png",
            MimeType = "image/png",
            FileSizeBytes = 1024,
            StoragePath = $"individual/2026/11/{newDocId:N}.png",
            Sha256Hash = "newhash",
            DocumentStatus = "PendingPromotion",
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        db.ProfileDocuments.AddRange(oldDoc, newDoc);

        var op = new DocumentUploadOperation
        {
            Id = Guid.NewGuid(),
            UserId = profile.UserId,
            UserProfileId = profile.Id,
            DraftId = draft.Id,
            OperationKind = "DraftReplace",
            DocumentType = "IdentityFront",
            AccountType = "individual",
            TargetDocumentId = newDoc.Id,
            ReplacedDocumentId = oldDoc.Id,
            ReplacedDocumentPreviousStatus = originalStatus,
            ReplacedStoragePath = oldDoc.StoragePath,
            OriginalFileName = "new.png",
            DeclaredContentType = "image/png",
            VerifiedMimeType = "image/png",
            VerifiedExtension = ".png",
            FileSizeBytes = 1024,
            Sha256Hash = "newhash",
            TempRelativePath = "temp/missing_after_crash.tmp",
            PermanentRelativePath = newDoc.StoragePath,
            ExpectedEditVersion = draft.EditVersion,
            Status = DocumentUploadStatus.DatabaseCommitted,
            LeaseExpiresAtUtc = DateTimeOffset.UtcNow.AddMinutes(-5),
            CreatedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-10),
            UpdatedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-6)
        };
        db.DocumentUploadOperations.Add(op);
        await db.SaveChangesAsync();

        // Simulate recovery after restart
        var coordinator = CreateCoordinator(db);
        var processed1 = await coordinator.ProcessPendingOperationsAsync();
        Assert.True(processed1 >= 1);

        var reloadedOp = await db.DocumentUploadOperations.AsNoTracking().FirstAsync(x => x.Id == op.Id);
        var reloadedOldDoc = await db.ProfileDocuments.AsNoTracking().FirstAsync(x => x.Id == oldDoc.Id);
        var reloadedNewDoc = await db.ProfileDocuments.AsNoTracking().FirstOrDefaultAsync(x => x.Id == newDoc.Id);
        var reloadedDraft = await db.UserProfileDrafts.AsNoTracking().FirstAsync(x => x.Id == draft.Id);

        Assert.Equal(DocumentUploadStatus.Compensated, reloadedOp.Status);
        Assert.Equal("TEMP_FILE_MISSING", reloadedOp.FailureReason);
        Assert.Equal(originalStatus, reloadedOldDoc.DocumentStatus);
        Assert.Equal(originalRejectionReason, reloadedOldDoc.RejectionReason);
        Assert.Null(reloadedNewDoc);
        Assert.Equal(3, reloadedDraft.EditVersion);

        // Idempotent second recovery pass must not process or alter anything
        var processed2 = await coordinator.ProcessPendingOperationsAsync();
        Assert.Equal(0, processed2);
    }

    [Fact]
    public async Task Compensation_WhenNewerActiveDocumentExists_DoesNotRestoreSupersededDocument()
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db);

        var oldDoc = new ProfileDocument
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            DocumentType = "IdentityFront",
            FileName = "old.png",
            MimeType = "image/png",
            FileSizeBytes = 1024,
            StoragePath = "individual/2026/11/old.png",
            Sha256Hash = "oldhash",
            DocumentStatus = "Superseded",
            CreatedAtUtc = DateTimeOffset.UtcNow.AddDays(-2),
            UpdatedAtUtc = DateTimeOffset.UtcNow.AddDays(-1)
        };
        var newerActiveDoc = new ProfileDocument
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            DocumentType = "IdentityFront",
            FileName = "newer.png",
            MimeType = "image/png",
            FileSizeBytes = 1024,
            StoragePath = "individual/2026/11/newer.png",
            Sha256Hash = "newerhash",
            DocumentStatus = "Uploaded",
            CreatedAtUtc = DateTimeOffset.UtcNow.AddHours(-1),
            UpdatedAtUtc = DateTimeOffset.UtcNow.AddHours(-1)
        };
        db.ProfileDocuments.AddRange(oldDoc, newerActiveDoc);

        var op = new DocumentUploadOperation
        {
            Id = Guid.NewGuid(),
            UserId = profile.UserId,
            UserProfileId = profile.Id,
            OperationKind = "DraftReplace",
            DocumentType = "IdentityFront",
            AccountType = "individual",
            TargetDocumentId = Guid.NewGuid(),
            ReplacedDocumentId = oldDoc.Id,
            ReplacedDocumentPreviousStatus = "Rejected",
            OriginalFileName = "aborted.png",
            DeclaredContentType = "image/png",
            FileSizeBytes = 1024,
            TempRelativePath = "temp/missing.tmp",
            PermanentRelativePath = "individual/2026/11/aborted.png",
            Status = DocumentUploadStatus.DatabaseCommitted,
            LeaseExpiresAtUtc = DateTimeOffset.UtcNow.AddMinutes(-5),
            CreatedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-10),
            UpdatedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-6)
        };
        db.DocumentUploadOperations.Add(op);
        await db.SaveChangesAsync();

        var coordinator = CreateCoordinator(db);
        await coordinator.ProcessPendingOperationsAsync();

        var reloadedOld = await db.ProfileDocuments.AsNoTracking().FirstAsync(d => d.Id == oldDoc.Id);
        var reloadedNewer = await db.ProfileDocuments.AsNoTracking().FirstAsync(d => d.Id == newerActiveDoc.Id);

        Assert.Equal("Superseded", reloadedOld.DocumentStatus);
        Assert.Equal("Uploaded", reloadedNewer.DocumentStatus);
    }

    [Fact]
    public async Task SuccessfulReplacement_WithHistoricalSnapshotReference_KeepsReplacedDocSupersededAndPreservesSnapshotAndFile()
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db);

        // Save an actual permanent file for the historical document
        await using var oldStream = new MemoryStream(TestStorageFixture.ValidPngBytes());
        var oldTemp = await _storageFixture.StorageEngine.SaveTempFileAsync(oldStream, "old.png", "image/png");
        var oldPermPath = await _storageFixture.StorageEngine.PromoteTempFileAsync(oldTemp.TempRelativePath, "individual", ".png");

        var oldDoc = new ProfileDocument
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            DocumentType = "IdentityFront",
            FileName = "old.png",
            MimeType = "image/png",
            FileSizeBytes = oldTemp.FileSizeBytes,
            StoragePath = oldPermPath,
            Sha256Hash = oldTemp.Sha256Hash,
            DocumentStatus = "Uploaded",
            CreatedAtUtc = DateTimeOffset.UtcNow.AddDays(-1),
            UpdatedAtUtc = DateTimeOffset.UtcNow.AddDays(-1)
        };
        var snapshot = new VerificationSnapshot
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SubmissionNumber = 1,
            AccountType = "Customer",
            SnapshotDataPayload = "{}",
            SnapshotSha256 = "snapsha",
            CapturedAtUtc = DateTimeOffset.UtcNow.AddDays(-1)
        };
        var snapDoc = new VerificationSnapshotDocument
        {
            Id = Guid.NewGuid(),
            SnapshotId = snapshot.Id,
            DocumentId = oldDoc.Id,
            DocumentType = "IdentityFront",
            FileName = "old.png",
            MimeType = "image/png",
            FileSizeBytes = oldDoc.FileSizeBytes,
            StoragePath = oldPermPath,
            Sha256Hash = oldTemp.Sha256Hash
        };
        db.ProfileDocuments.Add(oldDoc);
        db.VerificationSnapshots.Add(snapshot);
        db.VerificationSnapshotDocuments.Add(snapDoc);
        await db.SaveChangesAsync();

        var coordinator = CreateCoordinator(db);
        await using var newStream = new MemoryStream(ValidJpegBytes());
        var replaceResult = await coordinator.ExecuteUploadAsync(
            profile, null, "DraftReplace", "IdentityFront", "new.jpg", "image/jpeg", newStream, null, oldDoc);

        Assert.True(replaceResult.Succeeded);
        Assert.Equal("Uploaded", replaceResult.Value.Operation.ReplacedDocumentPreviousStatus);
        Assert.Equal(DocumentUploadStatus.Completed, replaceResult.Value.Operation.Status);

        var reloadedOld = await db.ProfileDocuments.AsNoTracking().FirstAsync(d => d.Id == oldDoc.Id);
        Assert.Equal("Superseded", reloadedOld.DocumentStatus);
        Assert.True(await _storageFixture.StorageEngine.FileExistsAsync(oldPermPath));
    }
}

