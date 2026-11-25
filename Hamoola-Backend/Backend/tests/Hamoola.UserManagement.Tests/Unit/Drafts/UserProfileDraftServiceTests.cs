using System.Text.Json;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure.Drafts;
using Hamoola.UserManagement.Infrastructure.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.Drafts;

public sealed class UserProfileDraftServiceTests : IDisposable
{
    private readonly TestStorageFixture _storageFixture = new();

    public void Dispose()
    {
        _storageFixture.Dispose();
    }

    [Fact]
    public async Task GetMyDraftAsync_Initial_CreatesDraftWithEmptyPayloadsAndVersion1_Per_SC01_And_AD028()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);
        var guard = new DocumentReferenceGuard(dbContext);
        var service = new UserProfileDraftService(
            dbContext,
            _storageFixture.StorageEngine,
            guard,
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

        var result = await service.GetMyDraftAsync(profile.UserId);

        Assert.True(result.Succeeded);
        Assert.NotNull(result.Value);
        Assert.Equal("Draft", result.Value.DraftStatus);
        Assert.Equal(1, result.Value.EditVersion);
        Assert.Null(result.Value.CommonIdentity);
        Assert.Null(result.Value.SpecializedData);
        Assert.Empty(result.Value.Documents);
    }

    [Fact]
    public async Task UpdateCommonIdentityAsync_UpdatesPayloadAndIncrementsVersion_Per_SC03()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);
        var guard = new DocumentReferenceGuard(dbContext);
        var service = new UserProfileDraftService(
            dbContext,
            _storageFixture.StorageEngine,
            guard,
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

        var request = new UpdatePersonalIdentityRequest(
            ExpectedEditVersion: 1,
            FirstName: "Updated",
            FatherName: "User",
            GrandfatherName: "Middle",
            FamilyName: "Name",
            IdentityType: IdentityDocumentType.NationalIdCard,
            Nationality: NationalityCode.Yemeni,
            NationalId: "1234567890",
            IssuingAuthority: "Civil Registry",
            IssueDate: new DateOnly(2020, 1, 1),
            ExpiryDate: new DateOnly(2030, 1, 1),
            PlaceOfBirth: "Sanaa",
            DateOfBirth: new DateOnly(1990, 1, 1));

        var result = await service.UpdatePersonalIdentityAsync(profile.UserId, request);

        Assert.True(result.Succeeded);
        Assert.NotNull(result.Value);
        Assert.Equal(2, result.Value.EditVersion);
        Assert.NotNull(result.Value.CommonIdentity);

        var reloadedDraft = await dbContext.UserProfileDrafts.FirstOrDefaultAsync(d => d.UserProfileId == profile.Id);
        Assert.NotNull(reloadedDraft);
        Assert.Equal(2, reloadedDraft.EditVersion);
    }

    [Fact]
    public async Task UpdateCommonIdentityAsync_VersionMismatch_Returns409Conflict_Per_SC02_D5()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);
        var guard = new DocumentReferenceGuard(dbContext);
        var service = new UserProfileDraftService(
            dbContext,
            _storageFixture.StorageEngine,
            guard,
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

        var request = new UpdatePersonalIdentityRequest(
            ExpectedEditVersion: 99, // Mismatch: current is 1
            FirstName: "Conflict",
            FamilyName: "User",
            NationalId: "1234567890",
            DateOfBirth: new DateOnly(1990, 1, 1));

        var result = await service.UpdatePersonalIdentityAsync(profile.UserId, request);

        Assert.False(result.Succeeded);
        Assert.Equal(409, result.StatusCode);
        Assert.Equal("CONCURRENCY_CONFLICT", result.ErrorCode);
    }

    [Fact]
    public async Task UpdateSpecializedDataAsync_ValidPayload_SavesAndAdvancesVersion_Per_SC04()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext, UserProfileType.IndividualMerchant);
        var guard = new DocumentReferenceGuard(dbContext);
        var service = new UserProfileDraftService(
            dbContext,
            _storageFixture.StorageEngine,
            guard,
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

        var specData = new Dictionary<string, object?>
        {
            ["companyName"] = "Fast Logistics Ltd",
            ["commercialRegisterNumber"] = "CR-998877"
        };

        var request = new UpdateSpecializedDataRequest(
            ExpectedEditVersion: 1,
            SpecializedData: specData);

        var result = await service.UpdateSpecializedDataAsync(profile.UserId, request);

        Assert.True(result.Succeeded);
        Assert.Equal(2, result.Value!.EditVersion);
    }

    [Fact]
    public async Task UploadDraftDocumentAsync_StoresPhysicalFileAndCreatesProfileDocument_Per_SC05()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);
        var guard = new DocumentReferenceGuard(dbContext);
        var service = new UserProfileDraftService(
            dbContext,
            _storageFixture.StorageEngine,
            guard,
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

        var pngBytes = TestStorageFixture.ValidPngBytes(2048);
        using var stream = new MemoryStream(pngBytes);

        var result = await service.UploadDraftDocumentAsync(
            profile.UserId,
            "IdentityFront",
            "id_front.png",
            "image/png",
            stream,
            expectedEditVersion: 1);

        Assert.True(result.Succeeded);
        Assert.NotNull(result.Value);
        Assert.Equal("IdentityFront", result.Value.DocumentType);
        Assert.Equal("Uploaded", result.Value.DocumentStatus);

        var savedDoc = await dbContext.ProfileDocuments.FindAsync(result.Value.DocumentId);
        Assert.NotNull(savedDoc);
        Assert.True(File.Exists(Path.Combine(_storageFixture.RootPath, savedDoc.StoragePath)));
    }

    [Fact]
    public async Task ReplaceDraftDocumentAsync_CreatesNewRecordAndMarksOldSuperseded_Per_OD_SC10_01()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);
        var guard = new DocumentReferenceGuard(dbContext);
        var service = new UserProfileDraftService(
            dbContext,
            _storageFixture.StorageEngine,
            guard,
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

        // 1. Initial upload
        var pngBytes = TestStorageFixture.ValidPngBytes(2048);
        using var stream1 = new MemoryStream(pngBytes);
        var uploadRes = await service.UploadDraftDocumentAsync(
            profile.UserId, "IdentityFront", "front_v1.png", "image/png", stream1, 1);
        Assert.True(uploadRes.Succeeded);
        var oldDocId = uploadRes.Value!.DocumentId;
        var oldDocEntity = await dbContext.ProfileDocuments.FindAsync(oldDocId);

        // Reference old document in a historical snapshot per OD-SC10-01
        var snapshot = new VerificationSnapshot
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SubmissionNumber = 1,
            AccountType = profile.AccountType.ToString(),
            SnapshotDataPayload = "{}",
            SnapshotSha256 = "snap_hash_old",
            CapturedAtUtc = DateTimeOffset.UtcNow
        };
        dbContext.VerificationSnapshots.Add(snapshot);
        var snapDoc = new VerificationSnapshotDocument
        {
            Id = Guid.NewGuid(),
            SnapshotId = snapshot.Id,
            DocumentId = oldDocId,
            DocumentType = "IdentityFront",
            FileName = "front_v1.png",
            MimeType = "image/png",
            FileSizeBytes = 2048,
            StoragePath = oldDocEntity!.StoragePath,
            Sha256Hash = oldDocEntity.Sha256Hash,
            CapturedAtUtc = DateTimeOffset.UtcNow
        };
        dbContext.VerificationSnapshotDocuments.Add(snapDoc);
        await dbContext.SaveChangesAsync();

        // 2. Replacement upload (current edit version is now 2)
        using var stream2 = new MemoryStream(pngBytes);
        var replaceRes = await service.ReplaceDraftDocumentAsync(
            profile.UserId, oldDocId, "front_v2.png", "image/png", stream2, 2);

        Assert.True(replaceRes.Succeeded);
        var newDocId = replaceRes.Value!.DocumentId;
        Assert.NotEqual(oldDocId, newDocId);

        // Verify old doc is Superseded and new doc is Uploaded
        var oldDoc = await dbContext.ProfileDocuments.FindAsync(oldDocId);
        var newDoc = await dbContext.ProfileDocuments.FindAsync(newDocId);
        Assert.NotNull(oldDoc);
        Assert.NotNull(newDoc);
        Assert.Equal("Superseded", oldDoc.DocumentStatus);
        Assert.Equal("Uploaded", newDoc.DocumentStatus);
    }

    [Fact]
    public async Task DeleteDraftDocumentAsync_WhenUnreferenced_DeletesPhysicalFile_Per_SC05_And_SC10()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);
        var guard = new DocumentReferenceGuard(dbContext);
        var service = new UserProfileDraftService(
            dbContext,
            _storageFixture.StorageEngine,
            guard,
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

        var pngBytes = TestStorageFixture.ValidPngBytes(1024);
        using var stream = new MemoryStream(pngBytes);
        var uploadRes = await service.UploadDraftDocumentAsync(
            profile.UserId, "IdentityFront", "delete_me.png", "image/png", stream, 1);

        var docId = uploadRes.Value!.DocumentId;
        var savedDoc = await dbContext.ProfileDocuments.FindAsync(docId);
        var fullPhysicalPath = Path.Combine(_storageFixture.RootPath, savedDoc!.StoragePath);
        Assert.True(File.Exists(fullPhysicalPath));

        var deleteRes = await service.DeleteDraftDocumentAsync(profile.UserId, docId, 2);
        Assert.True(deleteRes.Succeeded);

        // Both DB record and physical file must be deleted when unreferenced
        var docInDb = await dbContext.ProfileDocuments.FindAsync(docId);
        Assert.Null(docInDb);
        Assert.False(File.Exists(fullPhysicalPath));
    }

    [Fact]
    public async Task DeleteDraftDocumentAsync_WhenReferencedBySnapshot_ProtectsPhysicalFile_Per_SC10_And_AC_SC10_03()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);
        var guard = new DocumentReferenceGuard(dbContext);
        var service = new UserProfileDraftService(
            dbContext,
            _storageFixture.StorageEngine,
            guard,
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

        var pngBytes = TestStorageFixture.ValidPngBytes(1024);
        using var stream = new MemoryStream(pngBytes);
        var uploadRes = await service.UploadDraftDocumentAsync(
            profile.UserId, "IdentityFront", "protect_me.png", "image/png", stream, 1);

        var docId = uploadRes.Value!.DocumentId;
        var savedDoc = await dbContext.ProfileDocuments.FindAsync(docId);
        var fullPhysicalPath = Path.Combine(_storageFixture.RootPath, savedDoc!.StoragePath);

        // Create snapshot referencing this document
        var snapshot = new VerificationSnapshot
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SubmissionNumber = 1,
            AccountType = profile.AccountType.ToString(),
            SnapshotDataPayload = "{}",
            SnapshotSha256 = "snapshot_hash_1",
            CapturedAtUtc = DateTimeOffset.UtcNow
        };
        dbContext.VerificationSnapshots.Add(snapshot);

        var snapDoc = new VerificationSnapshotDocument
        {
            Id = Guid.NewGuid(),
            SnapshotId = snapshot.Id,
            DocumentId = docId,
            DocumentType = "IdentityFront",
            FileName = "protect_me.png",
            MimeType = "image/png",
            FileSizeBytes = 1024,
            StoragePath = savedDoc.StoragePath,
            Sha256Hash = savedDoc.Sha256Hash,
            CapturedAtUtc = DateTimeOffset.UtcNow
        };
        dbContext.VerificationSnapshotDocuments.Add(snapDoc);
        await dbContext.SaveChangesAsync();

        // Delete from draft (current edit version is 2)
        var deleteRes = await service.DeleteDraftDocumentAsync(profile.UserId, docId, 2);
        Assert.True(deleteRes.Succeeded);

        // Document record preserved as Superseded (not active in draft)
        var docInDb = await dbContext.ProfileDocuments.FindAsync(docId);
        Assert.NotNull(docInDb);
        Assert.Equal("Superseded", docInDb.DocumentStatus);

        // AND physical file is protected and NOT deleted!
        Assert.True(File.Exists(fullPhysicalPath));
    }

    [Fact]
    public async Task ValidateReadinessAsync_IncompleteDraft_ReturnsNotReadyWithMissingItems_Per_SC08()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);
        var guard = new DocumentReferenceGuard(dbContext);
        var service = new UserProfileDraftService(
            dbContext,
            _storageFixture.StorageEngine,
            guard,
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

        var readiness = await service.ValidateReadinessAsync(profile.UserId);

        Assert.True(readiness.Succeeded);
        Assert.False(readiness.Value!.IsReady);
        Assert.Contains("FirstName", readiness.Value.MissingFields);
        Assert.Contains("FatherName", readiness.Value.MissingFields);
        Assert.Contains("GrandfatherName", readiness.Value.MissingFields);
        Assert.Contains("FamilyName", readiness.Value.MissingFields);
        Assert.Contains("NationalId", readiness.Value.MissingFields);
        Assert.NotEmpty(readiness.Value.MissingDocuments);

        // Read-only check: edit version must remain 1
        Assert.Equal(1, readiness.Value.EditVersion);
    }

    [Fact]
    public async Task SubmitDraftAsync_WhenReady_CreatesImmutableSnapshotAndVerificationRequest_Per_SC09()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);
        var guard = new DocumentReferenceGuard(dbContext);
        var service = new UserProfileDraftService(
            dbContext,
            _storageFixture.StorageEngine,
            guard,
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

        // 1. Populate identity
        await service.UpdatePersonalIdentityAsync(profile.UserId, new UpdatePersonalIdentityRequest(
            ExpectedEditVersion: 1,
            FirstName: "Salim",
            FatherName: "Ahmed",
            GrandfatherName: "Ali",
            FamilyName: "Hassan",
            IdentityType: IdentityDocumentType.NationalIdCard,
            Nationality: NationalityCode.Yemeni,
            NationalId: "7711223344",
            IssuingAuthority: "Civil Registry",
            IssueDate: new DateOnly(2020, 1, 1),
            ExpiryDate: new DateOnly(2030, 1, 1),
            PlaceOfBirth: "Aden",
            DateOfBirth: new DateOnly(1988, 5, 12)));

        // 2. Upload required documents (all 4 identity images)
        var pngBytes = TestStorageFixture.ValidPngBytes(1024);
        using (var s1 = new MemoryStream(pngBytes))
        {
            await service.UploadDraftDocumentAsync(profile.UserId, "PersonalPhoto", "photo.png", "image/png", s1, 2);
        }
        using (var s2 = new MemoryStream(pngBytes))
        {
            await service.UploadDraftDocumentAsync(profile.UserId, "IdentityFront", "front.png", "image/png", s2, 3);
        }
        using (var s3 = new MemoryStream(pngBytes))
        {
            await service.UploadDraftDocumentAsync(profile.UserId, "IdentityBack", "back.png", "image/png", s3, 4);
        }
        using (var s4 = new MemoryStream(pngBytes))
        {
            await service.UploadDraftDocumentAsync(profile.UserId, "IdentitySelfie", "selfie.png", "image/png", s4, 5);
        }

        // 3. Verify readiness
        var readiness = await service.ValidateReadinessAsync(profile.UserId);
        Assert.True(readiness.Value!.IsReady);

        // 4. Submit
        var submitRes = await service.SubmitDraftAsync(profile.UserId, new SubmitDraftRequest(readiness.Value.EditVersion));
        Assert.True(submitRes.Succeeded);
        Assert.NotEqual(Guid.Empty, submitRes.Value!.SnapshotId);
        Assert.NotEqual(Guid.Empty, submitRes.Value.RequestId);
        Assert.Equal(1, submitRes.Value.SubmissionNumber);
        Assert.Equal("Submitted", submitRes.Value.Status);

        // Verify DB persistence of Snapshot & Request
        var snapshot = await dbContext.VerificationSnapshots.FindAsync(submitRes.Value.SnapshotId);
        var vRequest = await dbContext.VerificationRequests.FindAsync(submitRes.Value.RequestId);
        Assert.NotNull(snapshot);
        Assert.NotNull(vRequest);
        Assert.Equal(profile.Id, snapshot.UserProfileId);
        Assert.Equal("Submitted", vRequest.RequestStatus);
        Assert.NotEmpty(snapshot.SnapshotSha256);

        // Verify Draft status changed to Submitted
        var draft = await dbContext.UserProfileDrafts.FirstOrDefaultAsync(d => d.UserProfileId == profile.Id);
        Assert.NotNull(draft);
        Assert.Equal("Submitted", draft.DraftStatus);
    }

    [Fact]
    public async Task SubmitDraftAsync_WhenAlreadySubmitted_Returns409Conflict_Per_AC_SC09_08()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);
        var guard = new DocumentReferenceGuard(dbContext);
        var service = new UserProfileDraftService(
            dbContext,
            _storageFixture.StorageEngine,
            guard,
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

        // Simulate active verification request
        var draft = new UserProfileDraft
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            DraftStatus = "Submitted",
            EditVersion = 5
        };
        dbContext.UserProfileDrafts.Add(draft);
        var existingSnapshot = new VerificationSnapshot
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SubmissionNumber = 1,
            AccountType = profile.AccountType.ToString(),
            SnapshotDataPayload = "{}",
            SnapshotSha256 = "snapshot_hash_existing",
            CapturedAtUtc = DateTimeOffset.UtcNow
        };
        dbContext.VerificationSnapshots.Add(existingSnapshot);

        var activeReq = new VerificationRequest
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SnapshotId = existingSnapshot.Id,
            SubmissionNumber = 1,
            RequestStatus = "Submitted"
        };
        dbContext.VerificationRequests.Add(activeReq);
        await dbContext.SaveChangesAsync();

        var submitRes = await service.SubmitDraftAsync(profile.UserId, new SubmitDraftRequest(5));
        Assert.False(submitRes.Succeeded);
        Assert.Equal(409, submitRes.StatusCode);
    }

    [Fact]
    public async Task ResumeDraftAsync_WhenFrozen_RestoresToDraftStatus_Per_SC06()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);
        var guard = new DocumentReferenceGuard(dbContext);
        var service = new UserProfileDraftService(
            dbContext,
            _storageFixture.StorageEngine,
            guard,
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

        var draft = new UserProfileDraft
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            DraftStatus = "Frozen",
            EditVersion = 3,
            FrozenAtUtc = DateTimeOffset.UtcNow.AddDays(-10)
        };
        dbContext.UserProfileDrafts.Add(draft);
        await dbContext.SaveChangesAsync();

        var resumeRes = await service.ResumeDraftAsync(profile.UserId, new ResumeDraftRequest(3));
        Assert.True(resumeRes.Succeeded);
        Assert.Equal("Draft", resumeRes.Value!.DraftStatus);
        Assert.NotNull(resumeRes.Value.ResumedAtUtc);

        var reloaded = await dbContext.UserProfileDrafts.FindAsync(draft.Id);
        Assert.NotNull(reloaded);
        Assert.Equal("Draft", reloaded.DraftStatus);
        Assert.NotNull(reloaded.ResumedAtUtc);
    }
}