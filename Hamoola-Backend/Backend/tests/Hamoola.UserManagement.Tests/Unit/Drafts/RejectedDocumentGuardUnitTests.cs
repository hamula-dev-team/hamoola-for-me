using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure.Coordinators;
using Hamoola.UserManagement.Infrastructure.Drafts;
using Hamoola.UserManagement.Infrastructure.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.Drafts;

public sealed class RejectedDocumentGuardUnitTests : IDisposable
{
    private readonly TestStorageFixture _storageFixture = new();

    public void Dispose()
    {
        _storageFixture.Dispose();
    }

    [Fact]
    public async Task ReopenDraft_MarksTargetedDocumentRejected_AndLeavesOtherDocumentsUntouched()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext, UserAccountType.IndividualMerchant);
        var now = DateTimeOffset.UtcNow;

        var draft = new UserProfileDraft
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            FullName = profile.FullName,
            DraftStatus = "Submitted",
            EditVersion = 4,
            LastActivityAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var identityDoc = new ProfileDocument
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            DocumentType = "IdentityFront",
            FileName = "id.png",
            MimeType = "image/png",
            FileSizeBytes = 100,
            StoragePath = "commercial/2026/11/id.png",
            Sha256Hash = "abc123",
            DocumentStatus = "Uploaded",
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var commercialDoc = new ProfileDocument
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            DocumentType = "CommercialRegistryPdf",
            FileName = "cr.pdf",
            MimeType = "application/pdf",
            FileSizeBytes = 200,
            StoragePath = "commercial/2026/11/cr.pdf",
            Sha256Hash = "def456",
            DocumentStatus = "Uploaded",
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var snapshot = new VerificationSnapshot
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SubmissionNumber = 1,
            AccountType = "IndividualMerchant",
            SnapshotDataPayload = "{}",
            SnapshotSha256 = "abc123",
            CapturedAtUtc = now
        };

        var vRequest = new VerificationRequest
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SnapshotId = snapshot.Id,
            RequestStatus = "Submitted",
            SubmittedAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        dbContext.UserProfileDrafts.Add(draft);
        dbContext.ProfileDocuments.AddRange(identityDoc, commercialDoc);
        dbContext.VerificationSnapshots.Add(snapshot);
        dbContext.VerificationRequests.Add(vRequest);
        await dbContext.SaveChangesAsync();

        var coordinator = new DraftActionRequiredCoordinator(
            dbContext,
            NullLogger<DraftActionRequiredCoordinator>.Instance);

        var result = await coordinator.ReopenDraftForActionRequiredAsync(new DraftReopenExecutionRequest(
            VerificationCaseId: Guid.NewGuid(),
            VerificationRequestId: vRequest.Id,
            UserId: profile.UserId,
            ReviewerAdminId: Guid.NewGuid(),
            RejectionReasons:
            [
                new RejectionReasonContractItem("Document", "IdentityFront", "BLURRY_IMAGE", "Image is blurry", true)
            ],
            ReviewNotes: "Please replace ID front",
            RejectedAtUtc: now.AddMinutes(1)));

        Assert.True(result.Succeeded);

        var updatedDraft = await dbContext.UserProfileDrafts.FirstAsync(d => d.Id == draft.Id);
        Assert.Equal("ActionRequired", updatedDraft.DraftStatus);

        var updatedIdentity = await dbContext.ProfileDocuments.FirstAsync(d => d.Id == identityDoc.Id);
        Assert.Equal("Rejected", updatedIdentity.DocumentStatus);
        Assert.Contains("BLURRY_IMAGE", updatedIdentity.RejectionReason);

        var updatedCommercial = await dbContext.ProfileDocuments.FirstAsync(d => d.Id == commercialDoc.Id);
        Assert.Equal("Uploaded", updatedCommercial.DocumentStatus);
        Assert.Null(updatedCommercial.RejectionReason);
    }

    [Fact]
    public async Task ReopenDraft_IsIdempotent_WhenCalledRepeatedlyForSameRejectedRequest()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext, UserAccountType.Customer);
        var now = DateTimeOffset.UtcNow;

        var draft = new UserProfileDraft
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            FullName = profile.FullName,
            DraftStatus = "Submitted",
            EditVersion = 2,
            LastActivityAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var doc = new ProfileDocument
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            DocumentType = "IdentityFront",
            FileName = "id.png",
            MimeType = "image/png",
            FileSizeBytes = 100,
            StoragePath = "individual/2026/11/id.png",
            Sha256Hash = "abc",
            DocumentStatus = "Uploaded",
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var snapshot = new VerificationSnapshot
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SubmissionNumber = 1,
            AccountType = "Customer",
            SnapshotDataPayload = "{}",
            SnapshotSha256 = "abc123",
            CapturedAtUtc = now
        };

        var vRequest = new VerificationRequest
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SnapshotId = snapshot.Id,
            RequestStatus = "Submitted",
            SubmittedAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        dbContext.UserProfileDrafts.Add(draft);
        dbContext.ProfileDocuments.Add(doc);
        dbContext.VerificationSnapshots.Add(snapshot);
        dbContext.VerificationRequests.Add(vRequest);
        await dbContext.SaveChangesAsync();

        var coordinator = new DraftActionRequiredCoordinator(
            dbContext,
            NullLogger<DraftActionRequiredCoordinator>.Instance);

        var req = new DraftReopenExecutionRequest(
            Guid.NewGuid(),
            vRequest.Id,
            profile.UserId,
            Guid.NewGuid(),
            [new RejectionReasonContractItem("Document", "IdentityFront", "EXPIRED", "ID expired", true)],
            "Expired ID",
            now);

        var first = await coordinator.ReopenDraftForActionRequiredAsync(req);
        var versionAfterFirst = (await dbContext.UserProfileDrafts.FirstAsync(d => d.Id == draft.Id)).EditVersion;

        var second = await coordinator.ReopenDraftForActionRequiredAsync(req);
        var versionAfterSecond = (await dbContext.UserProfileDrafts.FirstAsync(d => d.Id == draft.Id)).EditVersion;

        Assert.True(first.Succeeded);
        Assert.True(second.Succeeded);
        Assert.Equal(versionAfterFirst, versionAfterSecond);
    }

    [Fact]
    public async Task SubmitDraftAsync_WithRejectedDocument_FailsWith409_WithoutCreatingSnapshotOrRequest()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext, UserAccountType.Customer);
        var now = DateTimeOffset.UtcNow;

        var draft = new UserProfileDraft
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            FullName = "Guard Unit User",
            DraftStatus = "ActionRequired",
            CommonIdentityPayload = "{\"fullName\":\"Guard Unit User\",\"nationalId\":\"1234567890\",\"dateOfBirth\":\"1990-01-01\"}",
            EditVersion = 3,
            LastActivityAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        dbContext.UserProfileDrafts.Add(draft);
        dbContext.ProfileDocuments.AddRange(
            new ProfileDocument
            {
                Id = Guid.NewGuid(),
                UserProfileId = profile.Id,
                DocumentType = "IdentityFront",
                FileName = "id.png",
                MimeType = "image/png",
                FileSizeBytes = 100,
                StoragePath = "individual/2026/11/id.png",
                Sha256Hash = "abc",
                DocumentStatus = "Rejected",
                RejectionReason = "BLURRY_IMAGE: Blurry",
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            },
            new ProfileDocument
            {
                Id = Guid.NewGuid(),
                UserProfileId = profile.Id,
                DocumentType = "PersonalPhoto",
                FileName = "photo.png",
                MimeType = "image/png",
                FileSizeBytes = 100,
                StoragePath = "individual/2026/11/photo.png",
                Sha256Hash = "def",
                DocumentStatus = "Uploaded",
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            });
        await dbContext.SaveChangesAsync();

        var service = new UserProfileDraftService(
            dbContext,
            _storageFixture.StorageEngine,
            new DocumentReferenceGuard(dbContext),
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

        var submitResult = await service.SubmitDraftAsync(profile.UserId, new SubmitDraftRequest(3));

        Assert.False(submitResult.Succeeded);
        Assert.Equal(409, submitResult.StatusCode);
        Assert.Equal("REJECTED_DOCUMENTS_NOT_REPLACED", submitResult.ErrorCode);
        Assert.Equal(0, await dbContext.VerificationSnapshots.CountAsync(s => s.UserProfileId == profile.Id));
        Assert.Equal(0, await dbContext.VerificationRequests.CountAsync(r => r.UserProfileId == profile.Id));

        var unchangedDraft = await dbContext.UserProfileDrafts.FirstAsync(d => d.Id == draft.Id);
        Assert.Equal("ActionRequired", unchangedDraft.DraftStatus);
        Assert.Equal(3, unchangedDraft.EditVersion);
    }

    [Fact]
    public async Task SubmitDraftAsync_WhenTwoRejectedAndOnlyOneReplaced_StillBlocksWith409()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext, UserAccountType.Customer);
        var now = DateTimeOffset.UtcNow;

        var draft = new UserProfileDraft
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            FullName = "Two Rejected User",
            DraftStatus = "ActionRequired",
            CommonIdentityPayload = "{\"fullName\":\"Two Rejected User\",\"nationalId\":\"1234567890\",\"dateOfBirth\":\"1990-01-01\"}",
            EditVersion = 4,
            LastActivityAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        dbContext.UserProfileDrafts.Add(draft);
        dbContext.ProfileDocuments.AddRange(
            new ProfileDocument
            {
                Id = Guid.NewGuid(),
                UserProfileId = profile.Id,
                DocumentType = "IdentityFront",
                FileName = "id_old.png",
                MimeType = "image/png",
                FileSizeBytes = 100,
                StoragePath = "individual/2026/11/id_old.png",
                Sha256Hash = "old",
                DocumentStatus = "Superseded",
                RejectionReason = "BLURRY_IMAGE",
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            },
            new ProfileDocument
            {
                Id = Guid.NewGuid(),
                UserProfileId = profile.Id,
                DocumentType = "IdentityFront",
                FileName = "id_new.png",
                MimeType = "image/png",
                FileSizeBytes = 120,
                StoragePath = "individual/2026/11/id_new.png",
                Sha256Hash = "new",
                DocumentStatus = "Uploaded",
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            },
            new ProfileDocument
            {
                Id = Guid.NewGuid(),
                UserProfileId = profile.Id,
                DocumentType = "PersonalPhoto",
                FileName = "photo_bad.png",
                MimeType = "image/png",
                FileSizeBytes = 100,
                StoragePath = "individual/2026/11/photo_bad.png",
                Sha256Hash = "bad",
                DocumentStatus = "Rejected",
                RejectionReason = "FACE_NOT_VISIBLE",
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            });
        await dbContext.SaveChangesAsync();

        var service = new UserProfileDraftService(
            dbContext,
            _storageFixture.StorageEngine,
            new DocumentReferenceGuard(dbContext),
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

        var submitResult = await service.SubmitDraftAsync(profile.UserId, new SubmitDraftRequest(4));

        Assert.False(submitResult.Succeeded);
        Assert.Equal(409, submitResult.StatusCode);
        Assert.Equal("REJECTED_DOCUMENTS_NOT_REPLACED", submitResult.ErrorCode);
        Assert.Contains("PersonalPhoto", submitResult.ErrorMessage);
        Assert.Equal(0, await dbContext.VerificationSnapshots.CountAsync(s => s.UserProfileId == profile.Id));
        Assert.Equal(0, await dbContext.VerificationRequests.CountAsync(r => r.UserProfileId == profile.Id));
    }
}
