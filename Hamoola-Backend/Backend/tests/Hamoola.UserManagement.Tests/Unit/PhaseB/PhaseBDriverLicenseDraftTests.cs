using System.Security.Claims;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.DriverManagement.Application.DTOs;
using Hamoola.DriverManagement.Domain.Enums;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Coordinators;
using Hamoola.UserManagement.Infrastructure.Drafts;
using Hamoola.UserManagement.Infrastructure.Storage;
using Hamoola.UserManagement.Tests.Unit.Drafts;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.PhaseB;

[Collection("DocumentUploadRecovery")]
public sealed class PhaseBDriverLicenseDraftTests : IDisposable
{
    private readonly TestStorageFixture _storage = new();

    public void Dispose() => _storage.Dispose();

    private DriverLicenseDraftService CreateService(UserManagementDbContext db) =>
        new(
            db,
            _storage.StorageEngine,
            new DocumentReferenceGuard(db),
            TimeProvider.System,
            NullLogger<DriverLicenseDraftService>.Instance);

    [Fact]
    public async Task SaveLicenseDraft_RejectsNonDriver_AndEnforcesFiveYearExpiryConsistency()
    {
        using var db = TestDbContextHelper.CreateDbContext();
        var individualProfile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Customer, "Individual User");
        var driverProfile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Driver User");

        var svc = CreateService(db);

        var forbidden = await svc.GetMyLicenseDraftAsync(individualProfile.UserId);
        Assert.False(forbidden.Succeeded);
        Assert.Equal(403, forbidden.StatusCode);

        var mismatchedExpiry = await svc.SaveLicenseDraftAsync(driverProfile.UserId, new UpdateDriverLicenseDraftRequest(
            1, "001234", DriverLicenseType.HeavyTransport, new DateOnly(2025, 8, 17), new DateOnly(2029, 8, 17), "Traffic Authority"));
        Assert.False(mismatchedExpiry.Succeeded);
        Assert.Equal(400, mismatchedExpiry.StatusCode);

        var validSave = await svc.SaveLicenseDraftAsync(driverProfile.UserId, new UpdateDriverLicenseDraftRequest(
            1, "001234", DriverLicenseType.HeavyTransport, new DateOnly(2025, 8, 17), new DateOnly(2030, 8, 17), "Traffic Authority"));
        Assert.True(validSave.Succeeded);
        Assert.Equal("001234", validSave.Value!.LicenseNumber);
        Assert.Equal(2, validSave.Value.EditVersion);
    }

    [Fact]
    public async Task UploadAndSubmit_RejectsPdf_AllowsExpiredLicenseSubmission_AndPromotesDriverLicense()
    {
        using var db = TestDbContextHelper.CreateDbContext();
        var driverProfile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Expired License Driver");
        var now = DateTimeOffset.UtcNow;

        var svc = CreateService(db);
        var saveRes = await svc.SaveLicenseDraftAsync(driverProfile.UserId, new UpdateDriverLicenseDraftRequest(
            1, "DL-998877", DriverLicenseType.PublicWorksVehicles, new DateOnly(2018, 1, 10), new DateOnly(2023, 1, 10), "Sanaa Traffic"));
        Assert.True(saveRes.Succeeded);

        await using var pdf = new MemoryStream(TestStorageFixture.ValidPdfBytes());
        var pdfReject = await svc.UploadLicenseDocumentAsync(driverProfile.UserId, "LicenseFrontImage", "bad.pdf", "application/pdf", pdf, 2);
        Assert.False(pdfReject.Succeeded);
        Assert.Equal(400, pdfReject.StatusCode);

        await using var frontPng = new MemoryStream(TestStorageFixture.ValidPngBytes());
        var frontUp = await svc.UploadLicenseDocumentAsync(driverProfile.UserId, "LicenseFrontImage", "front.png", "image/png", frontPng, 2);
        Assert.True(frontUp.Succeeded);

        await using var backPng = new MemoryStream(TestStorageFixture.ValidPngBytes());
        var backUp = await svc.UploadLicenseDocumentAsync(driverProfile.UserId, "LicenseBackImage", "back.png", "image/png", backPng, 3);
        Assert.True(backUp.Succeeded);

        var readiness = await svc.GetLicenseReadinessAsync(driverProfile.UserId);
        Assert.True(readiness.Value!.IsReady);

        var submitRes = await svc.SubmitLicenseDraftAsync(driverProfile.UserId, new SubmitDriverLicenseDraftRequest(4));
        Assert.True(submitRes.Succeeded);

        var snapshot = await db.VerificationSnapshots.FirstAsync(s => s.Id == submitRes.Value!.SnapshotId);
        Assert.Equal(DraftSubjectType.DriverLicense, snapshot.DraftSubjectType);

        var promoCoordinator = new DriverLicensePromotionCoordinator(
            db,
            NullLogger<DriverLicensePromotionCoordinator>.Instance);
        var promoRes = await promoCoordinator.PromoteDriverLicenseAsync(new PromotionExecutionRequest(
            Guid.NewGuid(), submitRes.Value.RequestId, driverProfile.UserId, Guid.NewGuid(), "Approved", now));
        Assert.True(promoRes.Succeeded);

        var reader = new DriverLicenseVerificationStatusReader(db);
        var status = await reader.GetDriverLicenseVerificationStatusAsync(driverProfile.UserId, driverProfile.Id);
        Assert.True(status.IsAvailable);
        Assert.True(status.IsDriverLicenseApproved);

        var dp = await db.DriverProfiles.FirstAsync(d => d.UserProfileId == driverProfile.Id);
        Assert.Equal("DL-998877", dp.DriverLicenseNumber);
        Assert.Equal(1, dp.OfficialLicenseVersion);
    }

    [Fact]
    public async Task IdentityAndGeneralStorage_RejectAndIsolate_DriverLicenseDocuments()
    {
        using var db = TestDbContextHelper.CreateDbContext();
        var driverProfile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Isolation Driver");

        var licenseSvc = CreateService(db);
        var identitySvc = new UserProfileDraftService(
            db,
            _storage.StorageEngine,
            new DocumentReferenceGuard(db),
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);
        var storageSvc = new PhysicalDocumentStorageService(
            db,
            _storage.StorageEngine,
            TimeProvider.System,
            NullLogger<PhysicalDocumentStorageService>.Instance);

        await using var frontStream = new MemoryStream(TestStorageFixture.ValidPngBytes(1024));
        var frontUp = await licenseSvc.UploadLicenseDocumentAsync(driverProfile.UserId, "LicenseFrontImage", "front.png", "image/png", frontStream, 1);
        Assert.True(frontUp.Succeeded);

        await using var backStream = new MemoryStream(TestStorageFixture.ValidPngBytes(1024));
        var backUp = await licenseSvc.UploadLicenseDocumentAsync(driverProfile.UserId, "LicenseBackImage", "back.png", "image/png", backStream, 2);
        Assert.True(backUp.Succeeded);

        // Simulate admin rejection of the license front document; Identity readiness/submit must remain unaffected.
        var licenseFrontEntity = await db.ProfileDocuments.FirstAsync(d => d.Id == frontUp.Value!.DocumentId);
        licenseFrontEntity.DocumentStatus = "Rejected";
        licenseFrontEntity.RejectionReason = "Glare on license";
        await db.SaveChangesAsync();

        var driverPrincipal = new ClaimsPrincipal(new ClaimsIdentity(
        [
            new Claim("sub", driverProfile.UserId.ToString()),
            new Claim(ClaimTypes.Role, "Driver")
        ], "TestAuth"));

        // 1. Identity routes reject License document uploads and hide/refuse replace, delete, and stream on license doc IDs.
        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes()))
        {
            var rejectFront = await identitySvc.UploadDraftDocumentAsync(driverProfile.UserId, "LicenseFrontImage", "f.png", "image/png", s, 1);
            Assert.False(rejectFront.Succeeded);
            Assert.Equal(400, rejectFront.StatusCode);
            Assert.Equal("DRIVER_LICENSE_DOCUMENT_EXCLUDED", rejectFront.ErrorCode);
        }

        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes()))
        {
            var rejectBack = await identitySvc.UploadDraftDocumentAsync(driverProfile.UserId, "licensebackimage", "b.png", "image/png", s, 1);
            Assert.False(rejectBack.Succeeded);
            Assert.Equal(400, rejectBack.StatusCode);
            Assert.Equal("DRIVER_LICENSE_DOCUMENT_EXCLUDED", rejectBack.ErrorCode);
        }

        var idViewBefore = await identitySvc.GetMyDraftAsync(driverProfile.UserId);
        Assert.True(idViewBefore.Succeeded);
        Assert.Empty(idViewBefore.Value!.Documents);

        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes(2048)))
        {
            var replaceAttempt = await identitySvc.ReplaceDraftDocumentAsync(driverProfile.UserId, frontUp.Value!.DocumentId, "hack.png", "image/png", s, 1);
            Assert.False(replaceAttempt.Succeeded);
            Assert.Equal(404, replaceAttempt.StatusCode);
        }

        var deleteAttempt = await identitySvc.DeleteDraftDocumentAsync(driverProfile.UserId, frontUp.Value!.DocumentId, 1);
        Assert.False(deleteAttempt.Succeeded);
        Assert.Equal(404, deleteAttempt.StatusCode);

        var streamAttempt = await identitySvc.GetDraftDocumentStreamAsync(driverProfile.UserId, frontUp.Value!.DocumentId, driverPrincipal);
        Assert.False(streamAttempt.Succeeded);
        Assert.Equal("NOT_FOUND", streamAttempt.ErrorCode);

        // 2. General PhysicalDocumentStorageService also rejects upload, stream, listing, and deletion of license docs.
        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes()))
        {
            var storageUp = await storageSvc.UploadDocumentAsync(driverProfile.UserId, "LicenseFrontImage", "f.png", "image/png", s);
            Assert.False(storageUp.Succeeded);
            Assert.Equal("DRIVER_LICENSE_DOCUMENT_EXCLUDED", storageUp.ErrorCode);
        }

        Assert.Empty(await storageSvc.GetUserDocumentsAsync(driverProfile.UserId));
        var storageStream = await storageSvc.GetDocumentStreamAsync(frontUp.Value!.DocumentId, driverPrincipal);
        Assert.False(storageStream.Succeeded);
        Assert.Equal("DOCUMENT_NOT_FOUND", storageStream.ErrorCode);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            storageSvc.DeleteDocumentAsync(frontUp.Value!.DocumentId, driverPrincipal));

        // License documents remain untouched on disk and DB.
        var untouched = await db.ProfileDocuments.AsNoTracking().FirstAsync(d => d.Id == frontUp.Value!.DocumentId);
        Assert.Equal("Rejected", untouched.DocumentStatus);
        Assert.True(await _storage.StorageEngine.FileExistsAsync(untouched.StoragePath));

        // 3. Personal Identity draft updates, uploads, readiness, and submit work normally and independently of License draft.
        var idEdit = await identitySvc.UpdatePersonalIdentityAsync(driverProfile.UserId, new UpdatePersonalIdentityRequest(
            1,
            FirstName: "Ali",
            FatherName: "Hasan",
            GrandfatherName: "Saleh",
            FamilyName: "Mansour",
            IdentityType: IdentityDocumentType.NationalIdCard,
            Nationality: NationalityCode.Yemeni,
            NationalId: "01234567890",
            IssuingAuthority: "Civil Registry",
            IssueDate: new DateOnly(2020, 1, 1),
            ExpiryDate: new DateOnly(2030, 1, 1),
            PlaceOfBirth: "Sanaa",
            DateOfBirth: new DateOnly(1992, 4, 15)));
        Assert.True(idEdit.Succeeded);
        var idVer = idEdit.Value!.EditVersion;

        foreach (var idDocType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            await using var s = new MemoryStream(TestStorageFixture.ValidPngBytes(1024));
            var up = await identitySvc.UploadDraftDocumentAsync(driverProfile.UserId, idDocType, $"{idDocType}.png", "image/png", s, idVer);
            Assert.True(up.Succeeded);
            idVer++;
        }

        var idReadiness = await identitySvc.ValidateReadinessAsync(driverProfile.UserId);
        Assert.True(idReadiness.Succeeded);
        Assert.True(idReadiness.Value!.IsReady);

        var idSubmit = await identitySvc.SubmitDraftAsync(driverProfile.UserId, new SubmitDraftRequest(idVer));
        Assert.True(idSubmit.Succeeded);

        // License draft still holds both documents and its own untouched EditVersion == 3.
        var licenseDraftView = await licenseSvc.GetMyLicenseDraftAsync(driverProfile.UserId);
        Assert.True(licenseDraftView.Succeeded);
        Assert.Equal(3, licenseDraftView.Value!.EditVersion);
        Assert.Equal(2, licenseDraftView.Value.Documents.Count);
    }

    [Fact]
    public async Task UploadLicenseDocument_ConcurrencyConflict_RollsBackAtomically_AndPreservesPreviousDocument()
    {
        using var setupDb = TestDbContextHelper.CreateDbContext();
        var driverProfile = await TestDbContextHelper.CreateTestProfileAsync(setupDb, UserProfileType.Driver, "Concurrent License Driver");
        var setupSvc = CreateService(setupDb);

        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes(1024)))
        {
            var initialUp = await setupSvc.UploadLicenseDocumentAsync(driverProfile.UserId, "LicenseFrontImage", "v1.png", "image/png", s, 1);
            Assert.True(initialUp.Succeeded);
        }

        // Verify atomic bump + DocumentUploadOperation link to DriverLicenseDraft.Id
        var licenseDraftAfterV1 = await setupDb.DriverLicenseDrafts.AsNoTracking().FirstAsync(d => d.UserProfileId == driverProfile.Id);
        var initialDoc = await setupDb.ProfileDocuments.AsNoTracking().FirstAsync(d => d.UserProfileId == driverProfile.Id);
        var initialOp = await setupDb.DocumentUploadOperations.AsNoTracking().FirstAsync(o => o.TargetDocumentId == initialDoc.Id);
        Assert.Equal(2, licenseDraftAfterV1.EditVersion);
        Assert.Equal(2, licenseDraftAfterV1.ConcurrencyVersion);
        Assert.Equal(licenseDraftAfterV1.Id, initialOp.DraftId);
        Assert.Equal(2, initialOp.ExpectedEditVersion);
        Assert.Equal(DocumentUploadStatus.Completed, initialOp.Status);

        // 1. Stale ExpectedEditVersion fast-fail + duplicate POST rejection
        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes(1536)))
        {
            var stale = await setupSvc.ReplaceLicenseDocumentAsync(driverProfile.UserId, initialDoc.Id, "stale.png", "image/png", s, 1);
            Assert.False(stale.Succeeded);
            Assert.Equal(409, stale.StatusCode);
            Assert.Equal("CONCURRENCY_CONFLICT", stale.ErrorCode);
        }

        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes(1536)))
        {
            var duplicatePost = await setupSvc.UploadLicenseDocumentAsync(driverProfile.UserId, "LicenseFrontImage", "dup.png", "image/png", s, 2);
            Assert.False(duplicatePost.Succeeded);
            Assert.Equal(409, duplicatePost.StatusCode);
            Assert.Equal("DOCUMENT_ALREADY_EXISTS", duplicatePost.ErrorCode);
        }

        // 2. Concurrent TX #3 DbUpdateConcurrencyException inside DocumentUploadCoordinator on PUT replace
        using var db1 = TestDbContextHelper.CreateDbContext();
        var svc1 = CreateService(db1);
        var preloaded = await svc1.GetMyLicenseDraftAsync(driverProfile.UserId);
        Assert.Equal(2, preloaded.Value!.EditVersion);

        using (var db2 = TestDbContextHelper.CreateDbContext())
        {
            var svc2 = CreateService(db2);
            var bump = await svc2.SaveLicenseDraftAsync(driverProfile.UserId, new UpdateDriverLicenseDraftRequest(
                2, "DL-CONC-99", DriverLicenseType.HeavyTransport, new DateOnly(2024, 1, 1), new DateOnly(2029, 1, 1), "Traffic"));
            Assert.True(bump.Succeeded);
            Assert.Equal(3, bump.Value!.EditVersion);
        }

        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes(2048)))
        {
            var conflict = await svc1.ReplaceLicenseDocumentAsync(driverProfile.UserId, initialDoc.Id, "v2.png", "image/png", s, 2);
            Assert.False(conflict.Succeeded);
            Assert.Equal(409, conflict.StatusCode);
            Assert.Equal("CONCURRENCY_CONFLICT", conflict.ErrorCode);
        }

        using var verifyDb = TestDbContextHelper.CreateDbContext();
        var finalDraft = await verifyDb.DriverLicenseDrafts.AsNoTracking().FirstAsync(d => d.UserProfileId == driverProfile.Id);
        var docs = await verifyDb.ProfileDocuments.AsNoTracking().Where(d => d.UserProfileId == driverProfile.Id).ToListAsync();
        Assert.Equal(3, finalDraft.EditVersion);
        Assert.Equal(3, finalDraft.ConcurrencyVersion);
        Assert.Single(docs);
        Assert.Equal(initialDoc.Id, docs[0].Id);
        Assert.Equal("Uploaded", docs[0].DocumentStatus);
        Assert.True(await _storage.StorageEngine.FileExistsAsync(initialDoc.StoragePath));

        var compensatedOp = await verifyDb.DocumentUploadOperations.AsNoTracking()
            .Where(o => o.UserProfileId == driverProfile.Id && o.Id != initialOp.Id)
            .SingleAsync();
        Assert.Equal(DocumentUploadStatus.Compensated, compensatedOp.Status);
        Assert.Equal("CONCURRENCY_CONFLICT", compensatedOp.FailureReason);
    }

    [Fact]
    public async Task UploadLicenseDocument_StoragePromotionFault_IsolatesPendingPromotion_AndRecoversCleanly()
    {
        var clock = new AdjustableClock(DateTimeOffset.Parse("2026-06-01T12:00:00Z"));
        var faultStorage = new FaultInjectingStorageEngine(_storage.StorageEngine);

        using var db = TestDbContextHelper.CreateDbContext();
        var driverProfile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Promotion Fault Driver");

        var services = new ServiceCollection();
        services.AddScoped(_ => TestDbContextHelper.CreateDbContext());
        using var sp = services.BuildServiceProvider();

        var coordinator = new DocumentUploadCoordinator(
            db,
            faultStorage,
            new DocumentReferenceGuard(db),
            clock,
            NullLogger<DocumentUploadCoordinator>.Instance,
            sp.GetRequiredService<IServiceScopeFactory>());

        var svc = new DriverLicenseDraftService(
            db,
            faultStorage,
            new DocumentReferenceGuard(db),
            clock,
            NullLogger<DriverLicenseDraftService>.Instance,
            uploadCoordinator: coordinator);

        var save = await svc.SaveLicenseDraftAsync(driverProfile.UserId, new UpdateDriverLicenseDraftRequest(
            1, "DL-FAULT-1", DriverLicenseType.HeavyTransport, new DateOnly(2025, 1, 1), new DateOnly(2030, 1, 1), "Traffic"));
        Assert.True(save.Succeeded); // EditVersion -> 2

        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes(1024)))
        {
            Assert.True((await svc.UploadLicenseDocumentAsync(driverProfile.UserId, "LicenseBackImage", "back.png", "image/png", s, 2)).Succeeded); // EditVersion -> 3
        }

        Guid front1Id;
        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes(1024)))
        {
            var front1Res = await svc.UploadLicenseDocumentAsync(driverProfile.UserId, "LicenseFrontImage", "front1.png", "image/png", s, 3);
            Assert.True(front1Res.Succeeded); // EditVersion -> 4
            front1Id = front1Res.Value!.DocumentId;
        }

        // Inject storage promotion fault on replacement (PUT) of LicenseFrontImage
        faultStorage.FailOnPromoteTemp = true;
        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes(2048)))
        {
            var faultRes = await svc.ReplaceLicenseDocumentAsync(driverProfile.UserId, front1Id, "front2.png", "image/png", s, 4);
            Assert.False(faultRes.Succeeded);
            Assert.Equal(500, faultRes.StatusCode);
            Assert.Equal("PROMOTION_TRANSIENT_FAILURE", faultRes.ErrorCode);
        }

        // TX #3 atomically committed EditVersion = 5 alongside PendingPromotion doc
        var draftView = await svc.GetMyLicenseDraftAsync(driverProfile.UserId);
        Assert.True(draftView.Succeeded);
        Assert.Equal(5, draftView.Value!.EditVersion);
        Assert.Single(draftView.Value.Documents); // PendingPromotion doc is hidden from active draft view
        Assert.Equal("LicenseBackImage", draftView.Value.Documents[0].DocumentType);

        // Readiness & submit refuse while promotion is pending
        var readinessWhilePending = await svc.GetLicenseReadinessAsync(driverProfile.UserId);
        Assert.False(readinessWhilePending.Value!.IsReady);
        Assert.Contains("LicenseFrontImage", readinessWhilePending.Value.MissingDocuments);

        var submitWhilePending = await svc.SubmitLicenseDraftAsync(driverProfile.UserId, new SubmitDriverLicenseDraftRequest(5));
        Assert.False(submitWhilePending.Succeeded);
        Assert.Equal(422, submitWhilePending.StatusCode);

        // Duplicate upload while PendingPromotion is blocked with 409 DOCUMENT_UPLOAD_PENDING_RECOVERY
        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes(1024)))
        {
            var blocked = await svc.UploadLicenseDocumentAsync(driverProfile.UserId, "LicenseFrontImage", "front3.png", "image/png", s, 5);
            Assert.False(blocked.Succeeded);
            Assert.Equal(409, blocked.StatusCode);
            Assert.Equal("DOCUMENT_UPLOAD_PENDING_RECOVERY", blocked.ErrorCode);
        }

        // Recover via DocumentUploadCoordinator after retry backoff
        faultStorage.FailOnPromoteTemp = false;
        clock.Advance(TimeSpan.FromMinutes(5));
        await coordinator.ProcessPendingOperationsAsync(CancellationToken.None);

        var draftAfterRecovery = await svc.GetMyLicenseDraftAsync(driverProfile.UserId);
        Assert.Equal(5, draftAfterRecovery.Value!.EditVersion);
        Assert.Equal(2, draftAfterRecovery.Value.Documents.Count);
        Assert.Contains(draftAfterRecovery.Value.Documents, d => d.DocumentType == "LicenseFrontImage" && d.FileName == "front2.png");

        var readyAfterRecovery = await svc.GetLicenseReadinessAsync(driverProfile.UserId);
        Assert.True(readyAfterRecovery.Value!.IsReady);

        var submitAfterRecovery = await svc.SubmitLicenseDraftAsync(driverProfile.UserId, new SubmitDriverLicenseDraftRequest(5));
        Assert.True(submitAfterRecovery.Succeeded);
    }

    [Fact]
    public async Task Phase3_DraftStates_And_HistoricalReferenceProtection_And_ApprovedImmutability()
    {
        using var db = TestDbContextHelper.CreateDbContext();
        var driver = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Phase3 State Driver");
        var otherDriver = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Phase3 Other Driver");
        var svc = CreateService(db);

        // 1. Validate required expectedEditVersion <= 0 rejected
        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes(1024)))
        {
            var badVer = await svc.UploadLicenseDocumentAsync(driver.UserId, "LicenseFrontImage", "f.png", "image/png", s, 0);
            Assert.False(badVer.Succeeded);
            Assert.Equal(400, badVer.StatusCode);
            Assert.Equal("EXPECTED_EDIT_VERSION_REQUIRED", badVer.ErrorCode);
        }

        // 2. Upload initial Front & Back + save fields in Draft state
        Assert.True((await svc.SaveLicenseDraftAsync(driver.UserId, new UpdateDriverLicenseDraftRequest(
            1, "DL-PH3-100", DriverLicenseType.HeavyTransport, new DateOnly(2024, 1, 1), new DateOnly(2029, 1, 1), "Sanaa Traffic"))).Succeeded);

        Guid frontDocId;
        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes(1024)))
        {
            var f = await svc.UploadLicenseDocumentAsync(driver.UserId, "LicenseFrontImage", "front1.png", "image/png", s, 2);
            Assert.True(f.Succeeded);
            frontDocId = f.Value!.DocumentId;
        }

        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes(1024)))
        {
            Assert.True((await svc.UploadLicenseDocumentAsync(driver.UserId, "LicenseBackImage", "back1.png", "image/png", s, 3)).Succeeded);
        }

        // Cross-driver documentId attempt on Replace and Delete -> 404 NotFound, and Stream -> FORBIDDEN
        var otherPrincipal = new ClaimsPrincipal(new ClaimsIdentity(
        [
            new Claim("sub", otherDriver.UserId.ToString()),
            new Claim(ClaimTypes.Role, "Driver")
        ], "TestAuth"));
        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes(1024)))
        {
            var crossReplace = await svc.ReplaceLicenseDocumentAsync(otherDriver.UserId, frontDocId, "x.png", "image/png", s, 1);
            Assert.False(crossReplace.Succeeded);
            Assert.Equal(404, crossReplace.StatusCode);
        }
        var crossDelete = await svc.DeleteLicenseDocumentAsync(otherDriver.UserId, frontDocId, 1);
        Assert.False(crossDelete.Succeeded);
        Assert.Equal(404, crossDelete.StatusCode);
        var crossStream = await svc.GetLicenseDocumentStreamAsync(otherDriver.UserId, frontDocId, otherPrincipal);
        Assert.False(crossStream.Succeeded);
        Assert.Equal("FORBIDDEN", crossStream.ErrorCode);

        // 3. Frozen state: preview allowed, all mutations rejected with 409 DRAFT_FROZEN
        var draftEntity = await db.DriverLicenseDrafts.FirstAsync(d => d.UserProfileId == driver.Id);
        draftEntity.DraftStatus = "Frozen";
        await db.SaveChangesAsync();

        var ownerPrincipal = new ClaimsPrincipal(new ClaimsIdentity(
        [
            new Claim("sub", driver.UserId.ToString()),
            new Claim(ClaimTypes.Role, "Driver")
        ], "TestAuth"));
        var frozenPreview = await svc.GetLicenseDocumentStreamAsync(driver.UserId, frontDocId, ownerPrincipal);
        Assert.True(frozenPreview.Succeeded);
        await frozenPreview.ContentStream!.DisposeAsync();

        Assert.Equal("DRAFT_FROZEN", (await svc.SaveLicenseDraftAsync(driver.UserId, new UpdateDriverLicenseDraftRequest(4, "MODIFIED", null, null, null, null))).ErrorCode);
        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes(1024)))
        {
            Assert.Equal("DRAFT_FROZEN", (await svc.UploadLicenseDocumentAsync(driver.UserId, "LicenseFrontImage", "x.png", "image/png", s, 4)).ErrorCode);
            Assert.Equal("DRAFT_FROZEN", (await svc.ReplaceLicenseDocumentAsync(driver.UserId, frontDocId, "x.png", "image/png", s, 4)).ErrorCode);
        }
        Assert.Equal("DRAFT_FROZEN", (await svc.DeleteLicenseDocumentAsync(driver.UserId, frontDocId, 4)).ErrorCode);
        Assert.Equal("DRAFT_FROZEN", (await svc.SubmitLicenseDraftAsync(driver.UserId, new SubmitDriverLicenseDraftRequest(4))).ErrorCode);

        // 4. UnderReview & Submitted states block mutations
        foreach (var lockedStatus in new[] { "Submitted", "UnderReview" })
        {
            draftEntity.DraftStatus = lockedStatus;
            await db.SaveChangesAsync();
            await using var s = new MemoryStream(TestStorageFixture.ValidPngBytes(1024));
            Assert.Equal("DRAFT_LOCKED", (await svc.ReplaceLicenseDocumentAsync(driver.UserId, frontDocId, "x.png", "image/png", s, 4)).ErrorCode);
            Assert.Equal("DRAFT_LOCKED", (await svc.DeleteLicenseDocumentAsync(driver.UserId, frontDocId, 4)).ErrorCode);
        }

        // 5. Submit cleanly in Draft state, then reopen via DriverLicenseActionRequiredCoordinator -> ActionRequired
        draftEntity.DraftStatus = "Draft";
        await db.SaveChangesAsync();
        var subRes = await svc.SubmitLicenseDraftAsync(driver.UserId, new SubmitDriverLicenseDraftRequest(4));
        Assert.True(subRes.Succeeded);

        var reopenCoordinator = new DriverLicenseActionRequiredCoordinator(db, NullLogger<DriverLicenseActionRequiredCoordinator>.Instance);
        var reopenRes = await reopenCoordinator.ReopenDriverLicenseDraftAsync(new DraftReopenExecutionRequest(
            Guid.NewGuid(),
            subRes.Value!.RequestId,
            driver.UserId,
            Guid.NewGuid(),
            [new RejectionReasonContractItem("Document", "LicenseFrontImage", "BLURRY", "Retake front", true)],
            "Blurry front image",
            DateTimeOffset.UtcNow));
        Assert.True(reopenRes.Succeeded);

        // Historically referenced doc: Delete in ActionRequired unlinks as Superseded & preserves row + physical file!
        var referencedDocPath = (await db.ProfileDocuments.AsNoTracking().FirstAsync(d => d.Id == frontDocId)).StoragePath;
        var delRef = await svc.DeleteLicenseDocumentAsync(driver.UserId, frontDocId, 4);
        Assert.True(delRef.Succeeded);

        var refRowAfterDel = await db.ProfileDocuments.AsNoTracking().FirstOrDefaultAsync(d => d.Id == frontDocId);
        Assert.NotNull(refRowAfterDel);
        Assert.Equal("Superseded", refRowAfterDel!.DocumentStatus);
        Assert.True(await _storage.StorageEngine.FileExistsAsync(referencedDocPath));

        // Upload new front image in ActionRequired (EditVersion 5 -> 6), verify unreferenced delete DOES remove row & file
        Guid unrefDocId;
        string unrefDocPath;
        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes(1536)))
        {
            var reup = await svc.UploadLicenseDocumentAsync(driver.UserId, "LicenseFrontImage", "front2.png", "image/png", s, 5);
            Assert.True(reup.Succeeded);
            unrefDocId = reup.Value!.DocumentId;
            unrefDocPath = (await db.ProfileDocuments.AsNoTracking().FirstAsync(d => d.Id == unrefDocId)).StoragePath;
        }
        Assert.True((await svc.DeleteLicenseDocumentAsync(driver.UserId, unrefDocId, 6)).Succeeded);
        Assert.Null(await db.ProfileDocuments.AsNoTracking().FirstOrDefaultAsync(d => d.Id == unrefDocId));
        Assert.False(await _storage.StorageEngine.FileExistsAsync(unrefDocPath));

        // Re-upload final front image (EditVersion 7 -> 8), resubmit, promote -> Approved
        Guid finalFrontId;
        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes(1536)))
        {
            var finalFront = await svc.UploadLicenseDocumentAsync(driver.UserId, "LicenseFrontImage", "front3.png", "image/png", s, 7);
            Assert.True(finalFront.Succeeded);
            finalFrontId = finalFront.Value!.DocumentId;
        }
        var resubmit = await svc.SubmitLicenseDraftAsync(driver.UserId, new SubmitDriverLicenseDraftRequest(8));
        Assert.True(resubmit.Succeeded);

        var promoCoordinator = new DriverLicensePromotionCoordinator(db, NullLogger<DriverLicensePromotionCoordinator>.Instance);
        Assert.True((await promoCoordinator.PromoteDriverLicenseAsync(new PromotionExecutionRequest(
            Guid.NewGuid(), resubmit.Value!.RequestId, driver.UserId, Guid.NewGuid(), "Approved", DateTimeOffset.UtcNow))).Succeeded);

        // 6. Approved state: ALL mutations & SaveLicenseDraftAsync fail with 409 DRAFT_APPROVED and NEVER reopen DraftStatus to Draft!
        var approvedSave = await svc.SaveLicenseDraftAsync(driver.UserId, new UpdateDriverLicenseDraftRequest(
            8, "HACKED-NUM", null, null, null, null));
        Assert.False(approvedSave.Succeeded);
        Assert.Equal(409, approvedSave.StatusCode);
        Assert.Equal("DRAFT_APPROVED", approvedSave.ErrorCode);

        await using (var s = new MemoryStream(TestStorageFixture.ValidPngBytes(1024)))
        {
            Assert.Equal("DRAFT_APPROVED", (await svc.ReplaceLicenseDocumentAsync(driver.UserId, finalFrontId, "hack.png", "image/png", s, 8)).ErrorCode);
        }
        Assert.Equal("DRAFT_APPROVED", (await svc.DeleteLicenseDocumentAsync(driver.UserId, finalFrontId, 8)).ErrorCode);
        Assert.Equal("DRAFT_APPROVED", (await svc.SubmitLicenseDraftAsync(driver.UserId, new SubmitDriverLicenseDraftRequest(8))).ErrorCode);

        var freshApprovedDraft = await db.DriverLicenseDrafts.AsNoTracking().FirstAsync(d => d.UserProfileId == driver.Id);
        Assert.Equal("Approved", freshApprovedDraft.DraftStatus);
        Assert.Equal("DL-PH3-100", freshApprovedDraft.LicenseNumber);
        Assert.Equal(8, freshApprovedDraft.EditVersion);
    }

    private sealed class AdjustableClock(DateTimeOffset now) : TimeProvider
    {
        private DateTimeOffset _now = now;
        public override DateTimeOffset GetUtcNow() => _now;
        public void Advance(TimeSpan delta) => _now = _now.Add(delta);
    }

    private sealed class FaultInjectingStorageEngine(IPhysicalStorageEngine inner) : IPhysicalStorageEngine
    {
        public bool FailOnPromoteTemp { get; set; }

        public Task<TempFileResult> SaveTempFileAsync(Stream contentStream, string originalFileName, string declaredContentType, CancellationToken cancellationToken = default) =>
            inner.SaveTempFileAsync(contentStream, originalFileName, declaredContentType, cancellationToken);

        public Task<TempFileResult> SaveTempFileAsync(Stream contentStream, string originalFileName, string declaredContentType, IReadOnlyCollection<string>? allowedExtensions, CancellationToken cancellationToken = default) =>
            inner.SaveTempFileAsync(contentStream, originalFileName, declaredContentType, allowedExtensions, cancellationToken);

        public Task<string> PromoteTempFileAsync(string tempRelativePath, string accountType, string extension, CancellationToken cancellationToken = default)
        {
            if (FailOnPromoteTemp) throw new IOException("Simulated disk move failure during PromoteTempFileAsync.");
            return inner.PromoteTempFileAsync(tempRelativePath, accountType, extension, cancellationToken);
        }

        public Task<string> PromoteTempFileToPathAsync(string tempRelativePath, string destinationRelativePath, CancellationToken cancellationToken = default)
        {
            if (FailOnPromoteTemp) throw new IOException("Simulated disk move failure during PromoteTempFileToPathAsync.");
            return inner.PromoteTempFileToPathAsync(tempRelativePath, destinationRelativePath, cancellationToken);
        }

        public Task<Stream> OpenReadStreamAsync(string relativePath, CancellationToken cancellationToken = default) =>
            inner.OpenReadStreamAsync(relativePath, cancellationToken);

        public Task<bool> DeleteFileAsync(string relativePath, CancellationToken cancellationToken = default) =>
            inner.DeleteFileAsync(relativePath, cancellationToken);

        public Task<bool> FileExistsAsync(string relativePath, CancellationToken cancellationToken = default) =>
            inner.FileExistsAsync(relativePath, cancellationToken);

        public Task<string> ComputeFileSha256Async(string relativePath, CancellationToken cancellationToken = default) =>
            inner.ComputeFileSha256Async(relativePath, cancellationToken);

        public Task<IReadOnlyList<PhysicalStorageFileInfo>> ListExpiredTempFilesAsync(TimeSpan olderThan, CancellationToken cancellationToken = default) =>
            inner.ListExpiredTempFilesAsync(olderThan, cancellationToken);

        public Task<IReadOnlyList<PhysicalStorageFileInfo>> ListPermanentFilesAsync(TimeSpan olderThan, CancellationToken cancellationToken = default) =>
            inner.ListPermanentFilesAsync(olderThan, cancellationToken);

        public string ResolveAndValidatePath(string relativePath) => inner.ResolveAndValidatePath(relativePath);
    }
}
