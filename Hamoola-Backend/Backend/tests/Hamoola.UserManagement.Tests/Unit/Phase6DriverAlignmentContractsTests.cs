using System.Security.Claims;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Drafts;
using Hamoola.UserManagement.Infrastructure.Storage;
using Hamoola.UserManagement.Tests.Unit.Drafts;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit;

[Collection("DocumentUploadRecovery")]
public sealed class Phase6DriverAlignmentContractsTests : IDisposable
{
    private readonly TestStorageFixture _storage = new();

    public void Dispose() => _storage.Dispose();

    private UserProfileDraftService CreateIdentityDraftService(UserManagementDbContext db) =>
        new(
            db,
            _storage.StorageEngine,
            new DocumentReferenceGuard(db),
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

    private DriverLicenseDraftService CreateLicenseDraftService(UserManagementDbContext db) =>
        new(
            db,
            _storage.StorageEngine,
            new DocumentReferenceGuard(db),
            TimeProvider.System,
            NullLogger<DriverLicenseDraftService>.Instance);

    private PhysicalDocumentStorageService CreatePhysicalStorageService(UserManagementDbContext db) =>
        new(
            db,
            _storage.StorageEngine,
            TimeProvider.System,
            NullLogger<PhysicalDocumentStorageService>.Instance);

    private static PostgreSqlProfileVerificationStatusReader CreateStatusReader()
    {
        var services = new ServiceCollection();
        services.AddScoped(_ => TestDbContextHelper.CreateDbContext());
        var provider = services.BuildServiceProvider();
        return new PostgreSqlProfileVerificationStatusReader(provider.GetRequiredService<IServiceScopeFactory>());
    }

    private static async Task<VerificationRequest> SeedVerificationRequestAsync(
        UserManagementDbContext db,
        UserProfile profile,
        DraftSubjectType? subjectType,
        string requestStatus,
        int submissionNumber,
        string? rejectionSummary = null,
        DateTimeOffset? timestampUtc = null)
    {
        var now = timestampUtc ?? DateTimeOffset.UtcNow;
        var snapshot = new VerificationSnapshot
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SubmissionNumber = submissionNumber,
            AccountType = profile.AccountType.ToString(),
            DraftSubjectType = subjectType,
            SnapshotDataPayload = "{}",
            SnapshotSha256 = "abc123",
            CapturedAtUtc = now
        };
        db.VerificationSnapshots.Add(snapshot);

        var request = new VerificationRequest
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SnapshotId = snapshot.Id,
            SubmissionNumber = submissionNumber,
            DraftSubjectType = subjectType,
            RequestStatus = requestStatus,
            RejectionReasonSummary = rejectionSummary,
            SubmittedAtUtc = now,
            DecidedAtUtc = requestStatus is "Approved" or "Rejected" ? now : null,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        db.VerificationRequests.Add(request);
        await db.SaveChangesAsync();
        return request;
    }

    [Fact]
    public async Task PersonalIdentityIsolation_AllFiveCases_StrictlyFilterPersonalIdentityOnly()
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var reader = CreateStatusReader();
        var draftService = CreateIdentityDraftService(db);

        // Case 1: PersonalIdentity request with identity draft
        var p1 = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Case1 Driver");
        var draft1 = await draftService.GetMyDraftAsync(p1.UserId);
        Assert.True(draft1.Succeeded);
        await db.Entry(await db.UserProfileDrafts.FirstAsync(d => d.UserProfileId == p1.Id)).ReloadAsync();
        var d1 = await db.UserProfileDrafts.FirstAsync(d => d.UserProfileId == p1.Id);
        d1.DraftStatus = "ActionRequired";
        await db.SaveChangesAsync();
        var req1 = await SeedVerificationRequestAsync(
            db, p1, DraftSubjectType.PersonalIdentity, "Rejected", 1, "Personal ID blurry");

        var s1 = await reader.GetStatusByUserProfileIdAsync(p1.Id);
        Assert.Equal(req1.Id, s1.VerificationId);
        Assert.Equal(VerificationStatus.Rejected, s1.Status);
        Assert.True(s1.CanEdit);
        var byId1 = await reader.GetByVerificationIdAsync(p1.UserId, req1.Id);
        Assert.NotNull(byId1);
        Assert.True(byId1!.CanEdit);
        var view1 = await draftService.GetMyDraftAsync(p1.UserId);
        Assert.Equal("Personal ID blurry", view1.Value!.RejectionInfo?.RejectionReasonSummary);

        // Case 2: DriverLicense request must NEVER bleed into PersonalIdentity status or RejectionInfo
        var p2 = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Case2 Driver");
        await draftService.GetMyDraftAsync(p2.UserId);
        var licReq2 = await SeedVerificationRequestAsync(
            db, p2, DraftSubjectType.DriverLicense, "Rejected", 1, "License expired");

        var s2 = await reader.GetStatusByUserProfileIdAsync(p2.Id);
        Assert.Null(s2.VerificationId);
        Assert.Equal(VerificationStatus.Draft, s2.Status);
        Assert.True(s2.CanEdit);
        var byId2 = await reader.GetByVerificationIdAsync(p2.UserId, licReq2.Id);
        Assert.NotNull(byId2);
        Assert.Equal(VerificationStatus.Rejected, byId2!.Status);
        Assert.False(byId2.CanEdit);
        var view2 = await draftService.GetMyDraftAsync(p2.UserId);
        Assert.Null(view2.Value!.RejectionInfo);

        // Case 3: Historical null request in Submitted state is excluded from PersonalIdentity
        var p3 = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Case3 Driver");
        await draftService.GetMyDraftAsync(p3.UserId);
        var nullSubmittedReq = await SeedVerificationRequestAsync(
            db, p3, null, "Submitted", 1);

        var s3 = await reader.GetStatusByUserProfileIdAsync(p3.Id);
        Assert.Null(s3.VerificationId);
        Assert.Equal(VerificationStatus.Draft, s3.Status);
        Assert.True(s3.CanEdit);
        var byId3 = await reader.GetByVerificationIdAsync(p3.UserId, nullSubmittedReq.Id);
        Assert.NotNull(byId3);
        Assert.Equal(VerificationStatus.Submitted, byId3!.Status);
        Assert.False(byId3.CanEdit);

        // Case 4: Historical null request in Rejected state is excluded from RejectionInfo
        var p4 = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Case4 Driver");
        await draftService.GetMyDraftAsync(p4.UserId);
        await SeedVerificationRequestAsync(db, p4, null, "Rejected", 1, "Legacy null rejection");

        var s4 = await reader.GetStatusByUserProfileIdAsync(p4.Id);
        Assert.Null(s4.VerificationId);
        Assert.Equal(VerificationStatus.Draft, s4.Status);
        var view4 = await draftService.GetMyDraftAsync(p4.UserId);
        Assert.Null(view4.Value!.RejectionInfo);

        // Case 5: Multiple requests (null Rejected, DriverLicense Submitted, PersonalIdentity Approved) -> PersonalIdentity wins
        var p5 = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Case5 Driver");
        var draftView5 = await draftService.GetMyDraftAsync(p5.UserId);
        var d5 = await db.UserProfileDrafts.FirstAsync(d => d.Id == draftView5.Value!.DraftId);
        d5.DraftStatus = "Approved";
        p5.IsIdentityApproved = true;
        p5.VerificationStatus = "Verified";
        await db.SaveChangesAsync();

        var tBase = DateTimeOffset.UtcNow.AddMinutes(-10);
        await SeedVerificationRequestAsync(db, p5, null, "Rejected", 1, "Legacy null", tBase);
        var idReq5 = await SeedVerificationRequestAsync(db, p5, DraftSubjectType.PersonalIdentity, "Approved", 2, null, tBase.AddMinutes(2));
        await SeedVerificationRequestAsync(db, p5, DraftSubjectType.DriverLicense, "Submitted", 3, null, tBase.AddMinutes(5));

        var s5 = await reader.GetStatusByUserProfileIdAsync(p5.Id);
        Assert.Equal(idReq5.Id, s5.VerificationId);
        Assert.Equal(VerificationStatus.Approved, s5.Status);
        Assert.False(s5.CanEdit);
    }

    [Fact]
    public async Task PendingUploadOperations_HandlesAllStatuses_SectionIsolation_AndUtcCompletedSupersession()
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Upload Ops Driver");
        var identitySvc = CreateIdentityDraftService(db);
        var licenseSvc = CreateLicenseDraftService(db);

        await identitySvc.GetMyDraftAsync(profile.UserId);
        await licenseSvc.GetMyLicenseDraftAsync(profile.UserId);

        var t0 = new DateTimeOffset(2026, 11, 29, 10, 0, 0, TimeSpan.Zero);

        // Active in-progress + retryable Failed in Identity section
        db.DocumentUploadOperations.AddRange(
            new DocumentUploadOperation
            {
                Id = Guid.NewGuid(),
                UserId = profile.UserId,
                UserProfileId = profile.Id,
                OperationKind = "DraftUpload",
                DocumentType = "PersonalPhoto",
                AccountType = "Driver",
                OriginalFileName = "photo.png",
                DeclaredContentType = "image/png",
                FileSizeBytes = 512,
                Status = DocumentUploadStatus.DatabaseCommitted,
                CreatedAtUtc = t0,
                UpdatedAtUtc = t0.AddSeconds(10)
            },
            new DocumentUploadOperation
            {
                Id = Guid.NewGuid(),
                UserId = profile.UserId,
                UserProfileId = profile.Id,
                OperationKind = "DraftUpload",
                DocumentType = "IdentityFront",
                AccountType = "Driver",
                OriginalFileName = "front.png",
                DeclaredContentType = "image/png",
                FileSizeBytes = 512,
                Status = DocumentUploadStatus.Failed,
                IsPermanentFailure = false,
                IsExhausted = false,
                RetryCount = 1,
                NextRetryAtUtc = t0.AddMinutes(2),
                CreatedAtUtc = t0,
                UpdatedAtUtc = t0.AddSeconds(20)
            },
            // Older Compensated & newer Terminal Exhausted Failed for IdentityBack -> only latest terminal remains
            new DocumentUploadOperation
            {
                Id = Guid.NewGuid(),
                UserId = profile.UserId,
                UserProfileId = profile.Id,
                OperationKind = "DraftUpload",
                DocumentType = "IdentityBack",
                AccountType = "Driver",
                OriginalFileName = "back1.png",
                DeclaredContentType = "image/png",
                FileSizeBytes = 512,
                Status = DocumentUploadStatus.Compensated,
                FailureReason = "OLD_FAIL",
                IsPermanentFailure = true,
                CreatedAtUtc = t0,
                CompensatedAtUtc = t0.AddSeconds(5),
                UpdatedAtUtc = t0.AddSeconds(5)
            },
            new DocumentUploadOperation
            {
                Id = Guid.NewGuid(),
                UserId = profile.UserId,
                UserProfileId = profile.Id,
                OperationKind = "DraftUpload",
                DocumentType = "IdentityBack",
                AccountType = "Driver",
                OriginalFileName = "back2.png",
                DeclaredContentType = "image/png",
                FileSizeBytes = 512,
                Status = DocumentUploadStatus.Failed,
                FailureReason = "MAX_RETRIES_EXHAUSTED",
                IsExhausted = true,
                RetryCount = 5,
                CreatedAtUtc = t0.AddMinutes(1),
                UpdatedAtUtc = t0.AddMinutes(1)
            },
            // IdentitySelfie: Compensated at 12:00 UTC (+03:00 15:00) superseded by Completed at 12:05 UTC (+00:00)
            new DocumentUploadOperation
            {
                Id = Guid.NewGuid(),
                UserId = profile.UserId,
                UserProfileId = profile.Id,
                OperationKind = "DraftUpload",
                DocumentType = "IdentitySelfie",
                AccountType = "Driver",
                OriginalFileName = "selfie_old.png",
                DeclaredContentType = "image/png",
                FileSizeBytes = 512,
                Status = DocumentUploadStatus.Compensated,
                FailureReason = "TEMP_IO_ERR",
                IsPermanentFailure = true,
                CreatedAtUtc = t0,
                CompensatedAtUtc = new DateTimeOffset(2026, 11, 29, 12, 0, 0, TimeSpan.Zero), // 12:00 UTC
                UpdatedAtUtc = new DateTimeOffset(2026, 11, 29, 12, 0, 0, TimeSpan.Zero)
            },
            new DocumentUploadOperation
            {
                Id = Guid.NewGuid(),
                UserId = profile.UserId,
                UserProfileId = profile.Id,
                OperationKind = "DraftUpload",
                DocumentType = "IdentitySelfie",
                AccountType = "Driver",
                OriginalFileName = "selfie_ok.png",
                DeclaredContentType = "image/png",
                FileSizeBytes = 512,
                Status = DocumentUploadStatus.Completed,
                CreatedAtUtc = t0,
                CompletedAtUtc = new DateTimeOffset(2026, 11, 29, 12, 5, 0, TimeSpan.Zero), // 12:05 UTC > 12:00 UTC
                UpdatedAtUtc = new DateTimeOffset(2026, 11, 29, 12, 5, 0, TimeSpan.Zero)
            },
            // Driver License ops must NOT appear in Identity and MUST appear in License
            new DocumentUploadOperation
            {
                Id = Guid.NewGuid(),
                UserId = profile.UserId,
                UserProfileId = profile.Id,
                OperationKind = "DraftReplace",
                DocumentType = DriverLicenseDraftService.LicenseFrontDocumentType,
                AccountType = "Driver",
                OriginalFileName = "lic_front.png",
                DeclaredContentType = "image/png",
                FileSizeBytes = 512,
                Status = DocumentUploadStatus.Compensated,
                FailureReason = "STAGING_PROMOTION_FAILED",
                IsPermanentFailure = true,
                CreatedAtUtc = t0,
                CompensatedAtUtc = t0.AddMinutes(3),
                UpdatedAtUtc = t0.AddMinutes(3)
            });

        await db.SaveChangesAsync();

        var idDraft = await identitySvc.GetMyDraftAsync(profile.UserId);
        Assert.True(idDraft.Succeeded);
        var idOps = idDraft.Value!.PendingUploadOperations!;
        Assert.Equal(3, idOps.Count);

        Assert.Contains(idOps, o => o.DocumentType == "PersonalPhoto" && o.Status == "DatabaseCommitted" && o.IsPendingPromotion);
        Assert.Contains(idOps, o => o.DocumentType == "IdentityFront" && o.Status == "Failed" && o.IsPendingPromotion);
        var backOp = Assert.Single(idOps, o => o.DocumentType == "IdentityBack");
        Assert.Equal("Failed", backOp.Status);
        Assert.True(backOp.IsExhausted);
        Assert.False(backOp.IsPendingPromotion);
        Assert.DoesNotContain(idOps, o => o.DocumentType == "IdentitySelfie");
        Assert.DoesNotContain(idOps, o => o.DocumentType == DriverLicenseDraftService.LicenseFrontDocumentType);

        var licDraft = await licenseSvc.GetMyLicenseDraftAsync(profile.UserId);
        Assert.True(licDraft.Succeeded);
        var licOp = Assert.Single(licDraft.Value!.PendingUploadOperations!);
        Assert.Equal(DriverLicenseDraftService.LicenseFrontDocumentType, licOp.DocumentType);
        Assert.Equal("Compensated", licOp.Status);
        Assert.False(licOp.IsPendingPromotion);
    }

    [Fact]
    public async Task DriverLicenseAndIdentityDraft_ApprovedBlocksAllMutations_WhileReadsStayOpen()
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Approved Guard Driver");
        var identitySvc = CreateIdentityDraftService(db);
        var licenseSvc = CreateLicenseDraftService(db);
        var storageSvc = CreatePhysicalStorageService(db);

        var draftRes = await identitySvc.GetMyDraftAsync(profile.UserId);
        Assert.True(draftRes.Succeeded);
        using (var png = new MemoryStream(TestStorageFixture.ValidPngBytes()))
        {
            var upRes = await identitySvc.UploadDraftDocumentAsync(profile.UserId, "PersonalPhoto", "photo.png", "image/png", png, 1);
            Assert.True(upRes.Succeeded);
        }

        var draft = await db.UserProfileDrafts.FirstAsync(d => d.UserProfileId == profile.Id);
        var doc = await db.ProfileDocuments.FirstAsync(d => d.UserProfileId == profile.Id);
        draft.DraftStatus = "Approved";
        profile.IsIdentityApproved = true;
        profile.VerificationStatus = "Verified";
        await db.SaveChangesAsync();

        Assert.Equal("DRAFT_APPROVED", (await identitySvc.UpdatePersonalIdentityAsync(profile.UserId, new UpdatePersonalIdentityRequest(draft.EditVersion, FirstName: "Hack"))).ErrorCode);
        Assert.Equal("DRAFT_APPROVED", (await identitySvc.UpdateSpecializedDataAsync(profile.UserId, new UpdateSpecializedDataRequest(draft.EditVersion, new()))).ErrorCode);
        Assert.Equal("DRAFT_APPROVED", (await identitySvc.ResumeDraftAsync(profile.UserId, new ResumeDraftRequest(draft.EditVersion))).ErrorCode);
        Assert.Equal("DRAFT_APPROVED", (await identitySvc.SubmitDraftAsync(profile.UserId, new SubmitDraftRequest(draft.EditVersion))).ErrorCode);
        using (var png2 = new MemoryStream(TestStorageFixture.ValidPngBytes()))
        {
            Assert.Equal("DRAFT_APPROVED", (await identitySvc.UploadDraftDocumentAsync(profile.UserId, "IdentityFront", "f.png", "image/png", png2, draft.EditVersion)).ErrorCode);
            png2.Position = 0;
            Assert.Equal("DRAFT_APPROVED", (await identitySvc.ReplaceDraftDocumentAsync(profile.UserId, doc.Id, "r.png", "image/png", png2, draft.EditVersion)).ErrorCode);
            png2.Position = 0;
            Assert.Equal("DRAFT_APPROVED", (await storageSvc.UploadDocumentAsync(profile.UserId, "IdentityBack", "b.png", "image/png", png2)).ErrorCode);
        }
        Assert.Equal("DRAFT_APPROVED", (await identitySvc.DeleteDraftDocumentAsync(profile.UserId, doc.Id, draft.EditVersion)).ErrorCode);

        var caller = new ClaimsPrincipal(new ClaimsIdentity([new Claim("sub", profile.UserId.ToString())], "Test"));
        await Assert.ThrowsAsync<InvalidOperationException>(() => storageSvc.DeleteDocumentAsync(doc.Id, caller));

        // Reads & streaming stay accessible
        Assert.True((await identitySvc.GetMyDraftAsync(profile.UserId)).Succeeded);
        Assert.True((await identitySvc.GetDraftDocumentStreamAsync(profile.UserId, doc.Id, caller)).Succeeded);
        Assert.True((await storageSvc.GetDocumentStreamAsync(doc.Id, caller)).Succeeded);

        // Verify ActionRequired RejectionReasonSummary on DriverLicenseDraftViewDto
        await licenseSvc.GetMyLicenseDraftAsync(profile.UserId);
        var licDraft = await db.DriverLicenseDrafts.FirstAsync(d => d.UserProfileId == profile.Id);
        licDraft.DraftStatus = "ActionRequired";
        await db.SaveChangesAsync();
        await SeedVerificationRequestAsync(db, profile, DraftSubjectType.DriverLicense, "Rejected", 1, "License number unreadable");

        var licView = await licenseSvc.GetMyLicenseDraftAsync(profile.UserId);
        Assert.True(licView.Succeeded);
        Assert.Equal("License number unreadable", licView.Value!.RejectionReasonSummary);
    }

    [Fact]
    public async Task Customer_ApprovedIdentityDraft_PreservesAD013_WhileLegacyBlockedWithDraftApproved()
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Customer, "Approved Customer AD013");
        var identitySvc = CreateIdentityDraftService(db);
        var storageSvc = CreatePhysicalStorageService(db);

        await identitySvc.GetMyDraftAsync(profile.UserId);
        var ver = 1;
        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var png = new MemoryStream(TestStorageFixture.ValidPngBytes());
            var upRes = await identitySvc.UploadDraftDocumentAsync(profile.UserId, docType, $"{docType}.png", "image/png", png, expectedEditVersion: ver++);
            Assert.True(upRes.Succeeded);
        }

        var draft = await db.UserProfileDrafts.FirstAsync(d => d.UserProfileId == profile.Id);
        var doc = await db.ProfileDocuments.FirstAsync(d => d.UserProfileId == profile.Id);
        draft.DraftStatus = "Approved";
        draft.CommonIdentityPayload = """{"firstName":"Ali","fatherName":"Saleh","grandfatherName":"Nasser","familyName":"Qahtan","identityType":"NationalIdCard","nationality":"Yemeni","nationalId":"1234567890","issuingAuthority":"Sanaa","issueDate":"2020-01-01","expiryDate":"2030-01-01","placeOfBirth":"Sanaa","dateOfBirth":"1990-01-01"}""";
        profile.IsIdentityApproved = true;
        profile.VerificationStatus = "Verified";
        profile.OfficialIdentityVersion = 1;
        profile.OfficialIdentityPayload = """{"firstName":"OfficialAli"}""";
        await db.SaveChangesAsync();

        // New draft endpoints MUST still allow Customer AD-013 Round-2 updates & submission
        var updateRes = await identitySvc.UpdatePersonalIdentityAsync(
            profile.UserId,
            new UpdatePersonalIdentityRequest(draft.EditVersion, FirstName: "AliRound2"));
        Assert.True(updateRes.Succeeded);
        Assert.Equal("Draft", updateRes.Value!.DraftStatus);

        var submitRes = await identitySvc.SubmitDraftAsync(
            profile.UserId,
            new SubmitDraftRequest(updateRes.Value.EditVersion));
        Assert.True(submitRes.Succeeded);
        Assert.Equal("Submitted", submitRes.Value!.Status);

        // Official approved data remains untouched until admin approval
        var reloadedProfile = await db.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profile.Id);
        Assert.Equal("Verified", reloadedProfile.VerificationStatus);
        Assert.True(reloadedProfile.IsIdentityApproved);
        Assert.Equal(1, reloadedProfile.OfficialIdentityVersion);
        Assert.Contains("OfficialAli", reloadedProfile.OfficialIdentityPayload);

        // Legacy storage endpoints MUST STILL be blocked with DRAFT_APPROVED for Customer
        using var png2 = new MemoryStream(TestStorageFixture.ValidPngBytes());
        Assert.Equal("DRAFT_APPROVED", (await storageSvc.UploadDocumentAsync(profile.UserId, "IdentityBack", "b.png", "image/png", png2)).ErrorCode);
        var caller = new ClaimsPrincipal(new ClaimsIdentity([new Claim("sub", profile.UserId.ToString())], "Test"));
        await Assert.ThrowsAsync<InvalidOperationException>(() => storageSvc.DeleteDocumentAsync(doc.Id, caller));
    }
}
