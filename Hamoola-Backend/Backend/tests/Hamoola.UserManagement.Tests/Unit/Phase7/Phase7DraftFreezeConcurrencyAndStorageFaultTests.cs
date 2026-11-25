using System.Text;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Drafts;
using Hamoola.UserManagement.Infrastructure.Storage;
using Hamoola.UserManagement.Infrastructure.Workers;
using Hamoola.UserManagement.Tests.Unit.Drafts;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.Phase7;

[Collection("DocumentUploadRecovery")]
public sealed class Phase7DraftFreezeConcurrencyAndStorageFaultTests : IDisposable
{
    private readonly TestStorageFixture _storageFixture = new();

    public void Dispose() => _storageFixture.Dispose();

    private sealed class AdjustableClock(DateTimeOffset now) : TimeProvider
    {
        private DateTimeOffset _now = now;
        public override DateTimeOffset GetUtcNow() => _now;
        public void Advance(TimeSpan delta) => _now = _now.Add(delta);
    }

    private sealed class FaultInjectingPhysicalStorageEngine(IPhysicalStorageEngine inner) : IPhysicalStorageEngine
    {
        public bool FailOnSaveTemp { get; set; }
        public bool FailOnPromoteTemp { get; set; }
        public bool FailOnDelete { get; set; }
        public int SaveTempCalls { get; private set; }
        public int PromoteTempCalls { get; private set; }
        public int DeleteCalls { get; private set; }
        public string? LastTempRelativePath { get; private set; }
        public string? LastPromotedRelativePath { get; private set; }

        public Task<TempFileResult> SaveTempFileAsync(
            Stream contentStream,
            string originalFileName,
            string declaredContentType,
            CancellationToken cancellationToken = default) =>
            SaveTempFileAsync(contentStream, originalFileName, declaredContentType, null, cancellationToken);

        public async Task<TempFileResult> SaveTempFileAsync(
            Stream contentStream,
            string originalFileName,
            string declaredContentType,
            IReadOnlyCollection<string>? allowedExtensions,
            CancellationToken cancellationToken = default)
        {
            SaveTempCalls++;
            if (FailOnSaveTemp)
            {
                throw new IOException("Simulated disk write failure during SaveTempFileAsync.");
            }

            var result = await inner.SaveTempFileAsync(contentStream, originalFileName, declaredContentType, allowedExtensions, cancellationToken);
            LastTempRelativePath = result.TempRelativePath;
            return result;
        }

        public async Task<string> PromoteTempFileAsync(
            string tempRelativePath,
            string accountType,
            string extension,
            CancellationToken cancellationToken = default)
        {
            PromoteTempCalls++;
            if (FailOnPromoteTemp)
            {
                throw new IOException("Simulated disk move failure during PromoteTempFileAsync.");
            }

            var path = await inner.PromoteTempFileAsync(tempRelativePath, accountType, extension, cancellationToken);
            LastPromotedRelativePath = path;
            return path;
        }

        public async Task<string> PromoteTempFileToPathAsync(
            string tempRelativePath,
            string destinationRelativePath,
            CancellationToken cancellationToken = default)
        {
            PromoteTempCalls++;
            if (FailOnPromoteTemp)
            {
                throw new IOException("Simulated disk move failure during PromoteTempFileToPathAsync.");
            }

            var path = await inner.PromoteTempFileToPathAsync(tempRelativePath, destinationRelativePath, cancellationToken);
            LastPromotedRelativePath = path;
            return path;
        }

        public Task<Stream> OpenReadStreamAsync(string relativePath, CancellationToken cancellationToken = default) =>
            inner.OpenReadStreamAsync(relativePath, cancellationToken);

        public Task<bool> DeleteFileAsync(string relativePath, CancellationToken cancellationToken = default)
        {
            DeleteCalls++;
            if (FailOnDelete)
            {
                throw new IOException("Simulated file deletion failure.");
            }

            return inner.DeleteFileAsync(relativePath, cancellationToken);
        }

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

    private sealed class FaultInjectingCaseIngestionService : IVerificationCaseIngestionService
    {
        public bool ShouldThrow { get; set; }
        public int Calls { get; private set; }
        public VerificationCaseIngestionRequest? LastRequest { get; private set; }

        public Task<VerificationCaseIngestionResult> IngestCaseAsync(
            VerificationCaseIngestionRequest request,
            CancellationToken cancellationToken = default)
        {
            Calls++;
            LastRequest = request;
            if (ShouldThrow)
            {
                throw new InvalidOperationException("Simulated Administration module outage during ingestion.");
            }

            return Task.FromResult(new VerificationCaseIngestionResult(true, Guid.NewGuid(), null));
        }
    }

    [Fact]
    public async Task StorageFault_SaveTempThrows_DoesNotLeaveTempFilesOrDbRows()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);
        var faultStorage = new FaultInjectingPhysicalStorageEngine(_storageFixture.StorageEngine)
        {
            FailOnSaveTemp = true
        };
        var service = new UserProfileDraftService(
            dbContext,
            faultStorage,
            new DocumentReferenceGuard(dbContext),
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

        using var stream = new MemoryStream(TestStorageFixture.ValidPngBytes());
        var result = await service.UploadDraftDocumentAsync(profile.UserId, "IdentityFront", "id.png", "image/png", stream, 1);

        Assert.False(result.Succeeded);
        Assert.Equal(400, result.StatusCode);
        Assert.Empty(Directory.EnumerateFiles(Path.Combine(_storageFixture.RootPath, "temp")));
        Assert.Empty(await dbContext.ProfileDocuments.AsNoTracking().Where(d => d.UserProfileId == profile.Id).ToListAsync());
        var draft = await dbContext.UserProfileDrafts.AsNoTracking().FirstAsync(d => d.UserProfileId == profile.Id);
        Assert.Equal(1, draft.EditVersion);
    }

    [Fact]
    public async Task StorageFault_PromoteTempThrows_RetainsDatabaseCommittedPendingRecovery_And_RecoversCleanly()
    {
        var clock = new AdjustableClock(DateTimeOffset.Parse("2026-06-01T12:00:00Z"));
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);
        var faultStorage = new FaultInjectingPhysicalStorageEngine(_storageFixture.StorageEngine)
        {
            FailOnPromoteTemp = true
        };
        var service = new UserProfileDraftService(
            dbContext,
            faultStorage,
            new DocumentReferenceGuard(dbContext),
            clock,
            NullLogger<UserProfileDraftService>.Instance);

        using var stream = new MemoryStream(TestStorageFixture.ValidPngBytes());
        var result = await service.UploadDraftDocumentAsync(profile.UserId, "IdentityFront", "id.png", "image/png", stream, 1);

        // AD-020: DatabaseCommitted succeeded before promotion failed -> HTTP 500, temp file preserved for recovery
        Assert.False(result.Succeeded);
        Assert.Equal(500, result.StatusCode);
        Assert.NotNull(faultStorage.LastTempRelativePath);
        Assert.True(await _storageFixture.StorageEngine.FileExistsAsync(faultStorage.LastTempRelativePath!));

        var pendingDoc = await dbContext.ProfileDocuments.AsNoTracking().SingleAsync(d => d.UserProfileId == profile.Id);
        Assert.Equal("PendingPromotion", pendingDoc.DocumentStatus);

        var op = await dbContext.DocumentUploadOperations.AsNoTracking().SingleAsync(o => o.UserProfileId == profile.Id);
        Assert.Equal(DocumentUploadStatus.DatabaseCommitted, op.Status);
        Assert.Equal(1, op.RetryCount);
        Assert.NotNull(op.NextRetryAtUtc);

        // DraftView & Readiness must NOT count PendingPromotion doc as completed/ready
        var view = await service.GetMyDraftAsync(profile.UserId);
        Assert.Empty(view.Value!.Documents);
        var readiness = await service.ValidateReadinessAsync(profile.UserId);
        Assert.False(readiness.Value!.IsReady);
        Assert.Contains(readiness.Value.ValidationErrors, e => e.Contains("PendingPromotion") || e.Contains("pending physical storage promotion"));

        // Clear fault and advance clock past backoff -> Recovery completes operation
        faultStorage.FailOnPromoteTemp = false;
        clock.Advance(TimeSpan.FromSeconds(10));
        var coordinator = new DocumentUploadCoordinator(
            dbContext,
            faultStorage,
            new DocumentReferenceGuard(dbContext),
            clock,
            NullLogger<DocumentUploadCoordinator>.Instance);
        var recoveredCount = await coordinator.ProcessPendingOperationsAsync();
        Assert.Equal(1, recoveredCount);

        var completedOp = await dbContext.DocumentUploadOperations.AsNoTracking().FirstAsync(o => o.Id == op.Id);
        Assert.Equal(DocumentUploadStatus.Completed, completedOp.Status);
        var uploadedDoc = await dbContext.ProfileDocuments.AsNoTracking().FirstAsync(d => d.Id == pendingDoc.Id);
        Assert.Equal("Uploaded", uploadedDoc.DocumentStatus);
        Assert.False(await _storageFixture.StorageEngine.FileExistsAsync(faultStorage.LastTempRelativePath!));
        Assert.True(await _storageFixture.StorageEngine.FileExistsAsync(uploadedDoc.StoragePath));
    }

    [Fact]
    public async Task StorageFault_DbCommitConflictDuringUpload_CompensatesStagingAndCreatesZeroPermanentFile()
    {
        await using var dbContext1 = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext1);
        var faultStorage = new FaultInjectingPhysicalStorageEngine(_storageFixture.StorageEngine);
        var service1 = new UserProfileDraftService(
            dbContext1,
            faultStorage,
            new DocumentReferenceGuard(dbContext1),
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

        // Ensure draft exists at EditVersion = 1
        var initDraft = await service1.GetMyDraftAsync(profile.UserId);
        Assert.True(initDraft.Succeeded);
        Assert.Equal(1, initDraft.Value!.EditVersion);

        // Simulate concurrent EditVersion bump in another DbContext between read and SaveChanges
        await using (var dbContext2 = TestDbContextHelper.CreateDbContext())
        {
            var service2 = new UserProfileDraftService(
                dbContext2,
                _storageFixture.StorageEngine,
                new DocumentReferenceGuard(dbContext2),
                TimeProvider.System,
                NullLogger<UserProfileDraftService>.Instance);
            var concurrentEdit = await service2.UpdatePersonalIdentityAsync(profile.UserId, new UpdatePersonalIdentityRequest(
                1, FirstName: "Concurrent", FamilyName: "Name", NationalId: "1234567890", DateOfBirth: new DateOnly(1992, 2, 2)));
            Assert.True(concurrentEdit.Succeeded);
            Assert.Equal(2, concurrentEdit.Value!.EditVersion);
        }

        // Wait: upload via service1 while its tracked draft in dbContext1 still thinks EditVersion == 1!
        using var stream = new MemoryStream(TestStorageFixture.ValidPngBytes());
        var conflictUpload = await service1.UploadDraftDocumentAsync(profile.UserId, "IdentityFront", "id.png", "image/png", stream, 1);

        Assert.False(conflictUpload.Succeeded);
        Assert.Equal(409, conflictUpload.StatusCode);
        Assert.Equal("CONCURRENCY_CONFLICT", conflictUpload.ErrorCode);
        Assert.Null(faultStorage.LastPromotedRelativePath);
        Assert.Empty(await dbContext1.ProfileDocuments.AsNoTracking().Where(d => d.UserProfileId == profile.Id).ToListAsync());
    }

    [Fact]
    public async Task StorageFault_ReplaceReferencedDocumentFailsOnConcurrency_PreservesHistoricalDocAndCleansNewFile()
    {
        await using var dbContext1 = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext1);
        var faultStorage = new FaultInjectingPhysicalStorageEngine(_storageFixture.StorageEngine);
        var service1 = new UserProfileDraftService(
            dbContext1,
            faultStorage,
            new DocumentReferenceGuard(dbContext1),
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

        using var initialStream = new MemoryStream(TestStorageFixture.ValidPngBytes(1024));
        var initialUpload = await service1.UploadDraftDocumentAsync(profile.UserId, "IdentityFront", "v1.png", "image/png", initialStream, 1);
        Assert.True(initialUpload.Succeeded);
        var oldDocId = initialUpload.Value!.DocumentId;

        var oldDoc = await dbContext1.ProfileDocuments.FirstAsync(d => d.Id == oldDocId);
        var snap = new VerificationSnapshot
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SubmissionNumber = 1,
            AccountType = "Individual",
            SnapshotDataPayload = "{}",
            SnapshotSha256 = "snap-hash",
            CapturedAtUtc = DateTimeOffset.UtcNow
        };
        dbContext1.VerificationSnapshots.Add(snap);
        dbContext1.VerificationSnapshotDocuments.Add(new VerificationSnapshotDocument
        {
            Id = Guid.NewGuid(),
            SnapshotId = snap.Id,
            DocumentId = oldDoc.Id,
            DocumentType = oldDoc.DocumentType,
            FileName = oldDoc.FileName,
            MimeType = oldDoc.MimeType,
            FileSizeBytes = oldDoc.FileSizeBytes,
            StoragePath = oldDoc.StoragePath,
            Sha256Hash = oldDoc.Sha256Hash,
            CapturedAtUtc = DateTimeOffset.UtcNow
        });
        await dbContext1.SaveChangesAsync();

        // Bump EditVersion externally to 3 using another DbContext while dbContext1 holds version 2
        await using (var dbContext2 = TestDbContextHelper.CreateDbContext())
        {
            var service2 = new UserProfileDraftService(
                dbContext2,
                _storageFixture.StorageEngine,
                new DocumentReferenceGuard(dbContext2),
                TimeProvider.System,
                NullLogger<UserProfileDraftService>.Instance);
            var update = await service2.UpdatePersonalIdentityAsync(profile.UserId, new UpdatePersonalIdentityRequest(
                2, FirstName: "Modified", FamilyName: "Name", NationalId: "1112223334", DateOfBirth: new DateOnly(1990, 5, 5)));
            Assert.True(update.Succeeded);
        }

        using var replaceStream = new MemoryStream(TestStorageFixture.ValidPngBytes(2048));
        var replaceConflict = await service1.ReplaceDraftDocumentAsync(profile.UserId, oldDocId, "v2.png", "image/png", replaceStream, 2);

        Assert.False(replaceConflict.Succeeded);
        Assert.Equal(409, replaceConflict.StatusCode);

        // Verify original referenced doc stayed Uploaded and physically preserved
        await using var verifyDb = TestDbContextHelper.CreateDbContext();
        var reloadedOld = await verifyDb.ProfileDocuments.AsNoTracking().FirstAsync(d => d.Id == oldDocId);
        Assert.Equal("Uploaded", reloadedOld.DocumentStatus);
        Assert.True(await _storageFixture.StorageEngine.FileExistsAsync(reloadedOld.StoragePath));
    }

    [Fact]
    public async Task StorageFault_TempCrashCleanup_And_Sha256TamperDetection()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);

        // 1. Orphaned temp file recovery after crash before promote
        using (var orphanStream = new MemoryStream(TestStorageFixture.ValidPngBytes()))
        {
            var orphan = await _storageFixture.StorageEngine.SaveTempFileAsync(orphanStream, "orphan.png", "image/png");
            File.SetLastWriteTimeUtc(_storageFixture.StorageEngine.ResolveAndValidatePath(orphan.TempRelativePath), DateTime.UtcNow.AddHours(-30));
        }

        var cleanupWorker = new DocumentCleanupWorker(
            _storageFixture.StorageEngine,
            Options.Create(_storageFixture.Options),
            NullLogger<DocumentCleanupWorker>.Instance);
        var cleaned = await cleanupWorker.PerformCleanupAsync(CancellationToken.None);
        Assert.Equal(1, cleaned);

        // 2. Physical SHA-256 tamper detection on SnapshotReader
        var service = new UserProfileDraftService(
            dbContext,
            _storageFixture.StorageEngine,
            new DocumentReferenceGuard(dbContext),
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance);

        using var idStream = new MemoryStream(TestStorageFixture.ValidPngBytes());
        var uploaded = await service.UploadDraftDocumentAsync(profile.UserId, "IdentityFront", "id.png", "image/png", idStream, 1);
        Assert.True(uploaded.Succeeded);

        var doc = await dbContext.ProfileDocuments.FirstAsync(d => d.Id == uploaded.Value!.DocumentId);
        var snapId = Guid.NewGuid();
        dbContext.VerificationSnapshots.Add(new VerificationSnapshot
        {
            Id = snapId,
            UserProfileId = profile.Id,
            SubmissionNumber = 1,
            AccountType = "Individual",
            SnapshotDataPayload = "{}",
            SnapshotSha256 = "sha-test",
            CapturedAtUtc = DateTimeOffset.UtcNow
        });
        dbContext.VerificationSnapshotDocuments.Add(new VerificationSnapshotDocument
        {
            Id = Guid.NewGuid(),
            SnapshotId = snapId,
            DocumentId = doc.Id,
            DocumentType = doc.DocumentType,
            FileName = doc.FileName,
            MimeType = doc.MimeType,
            FileSizeBytes = doc.FileSizeBytes,
            StoragePath = doc.StoragePath,
            Sha256Hash = doc.Sha256Hash,
            CapturedAtUtc = DateTimeOffset.UtcNow
        });
        await dbContext.SaveChangesAsync();

        // Tamper with a single byte on disk
        var fullPhysicalPath = _storageFixture.StorageEngine.ResolveAndValidatePath(doc.StoragePath);
        var bytes = await File.ReadAllBytesAsync(fullPhysicalPath);
        bytes[^1] ^= 0xFF;
        await File.WriteAllBytesAsync(fullPhysicalPath, bytes);

        var reader = new VerificationSnapshotReader(dbContext, _storageFixture.StorageEngine);
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            reader.OpenSnapshotDocumentStreamAsync(snapId, doc.Id, CancellationToken.None));
        Assert.Contains("Cryptographic integrity check failed", ex.Message);
    }

    [Fact]
    public async Task SingleDraftConstraint_ParallelInitialGetMyDraftCalls_CreateExactlyOneDraft()
    {
        await using var setupDb = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(setupDb);

        var results = await Task.WhenAll(Enumerable.Range(0, 6).Select(async _ =>
        {
            await using var db = TestDbContextHelper.CreateDbContext();
            var service = new UserProfileDraftService(
                db,
                _storageFixture.StorageEngine,
                new DocumentReferenceGuard(db),
                TimeProvider.System,
                NullLogger<UserProfileDraftService>.Instance);
            return await service.GetMyDraftAsync(profile.UserId);
        }));

        Assert.All(results, r => Assert.True(r.Succeeded));
        Assert.Single(results.Select(r => r.Value!.DraftId).Distinct());

        await using var verifyDb = TestDbContextHelper.CreateDbContext();
        Assert.Equal(1, await verifyDb.UserProfileDrafts.CountAsync(d => d.UserProfileId == profile.Id));
    }

    [Fact]
    public async Task DraftFreezeAndResume_90DayBoundary_BlocksEditsWhileFrozen_AndParallelResumes()
    {
        var clock = new AdjustableClock(DateTimeOffset.Parse("2026-01-01T00:00:00Z"));
        await using var setupDb = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(setupDb);

        var setupService = new UserProfileDraftService(
            setupDb,
            _storageFixture.StorageEngine,
            new DocumentReferenceGuard(setupDb),
            clock,
            NullLogger<UserProfileDraftService>.Instance);

        // Edit draft (EditVersion 1 -> 2, non-empty payload)
        var editRes = await setupService.UpdatePersonalIdentityAsync(profile.UserId, new UpdatePersonalIdentityRequest(
            1, FirstName: "Freeze", FatherName: "Test", FamilyName: "User", NationalId: "4455667788", DateOfBirth: new DateOnly(1991, 3, 15)));
        Assert.True(editRes.Succeeded);
        Assert.Equal(2, editRes.Value!.EditVersion);

        var services = new ServiceCollection();
        services.AddScoped(_ => TestDbContextHelper.CreateDbContext());
        using var sp = services.BuildServiceProvider();
        var worker = new DraftInactivityWorker(sp.GetRequiredService<IServiceScopeFactory>(), clock, NullLogger<DraftInactivityWorker>.Instance);

        // At 89d 23h -> MUST NOT freeze
        clock.Advance(TimeSpan.FromDays(89) + TimeSpan.FromHours(23));
        await worker.FreezeInactiveDraftsAsync();
        await using (var checkDb1 = TestDbContextHelper.CreateDbContext())
        {
            var d1 = await checkDb1.UserProfileDrafts.AsNoTracking().FirstAsync(d => d.UserProfileId == profile.Id);
            Assert.Equal("Draft", d1.DraftStatus);
            Assert.Null(d1.FrozenAtUtc);
        }

        // Cross 90 days (+2h) -> MUST freeze
        clock.Advance(TimeSpan.FromHours(2));
        await worker.FreezeInactiveDraftsAsync();
        await using (var checkDb2 = TestDbContextHelper.CreateDbContext())
        {
            var d2 = await checkDb2.UserProfileDrafts.AsNoTracking().FirstAsync(d => d.UserProfileId == profile.Id);
            Assert.Equal("Frozen", d2.DraftStatus);
            Assert.NotNull(d2.FrozenAtUtc);
        }

        // Edits/uploads/submit MUST be rejected with 409 DRAFT_FROZEN while Frozen (in a fresh request scope/DbContext)
        await using (var blockedDb = TestDbContextHelper.CreateDbContext())
        {
            var blockedService = new UserProfileDraftService(
                blockedDb,
                _storageFixture.StorageEngine,
                new DocumentReferenceGuard(blockedDb),
                clock,
                NullLogger<UserProfileDraftService>.Instance);
            var blockedEdit = await blockedService.UpdatePersonalIdentityAsync(profile.UserId, new UpdatePersonalIdentityRequest(
                2, FirstName: "Blocked", FamilyName: "Edit", NationalId: "4455667788", DateOfBirth: new DateOnly(1991, 3, 15)));
            Assert.False(blockedEdit.Succeeded);
            Assert.Equal(409, blockedEdit.StatusCode);
            Assert.Equal("DRAFT_FROZEN", blockedEdit.ErrorCode);
        }

        // Parallel Resume attempts with ExpectedEditVersion = 2
        var resumeResults = await Task.WhenAll(Enumerable.Range(0, 3).Select(async _ =>
        {
            await using var db = TestDbContextHelper.CreateDbContext();
            var svc = new UserProfileDraftService(
                db,
                _storageFixture.StorageEngine,
                new DocumentReferenceGuard(db),
                clock,
                NullLogger<UserProfileDraftService>.Instance);
            return await svc.ResumeDraftAsync(profile.UserId, new ResumeDraftRequest(2));
        }));

        // All 3 either succeeded cleanly (already Draft after winner resumed) or rejected concurrent resume cleanly; final EditVersion == 3
        Assert.All(resumeResults, r => Assert.True(r.Succeeded || r.StatusCode == 409));
        await using var verifyDb = TestDbContextHelper.CreateDbContext();
        var finalDraft = await verifyDb.UserProfileDrafts.AsNoTracking().FirstAsync(d => d.UserProfileId == profile.Id);
        Assert.Equal("Draft", finalDraft.DraftStatus);
        Assert.Equal(3, finalDraft.EditVersion);
        Assert.NotNull(finalDraft.ResumedAtUtc);
    }

    [Fact]
    public async Task CaseIngestionFault_DuringSubmit_PreservesSnapshotWithoutDoubleIngestionSideEffects()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);
        var faultIngestion = new FaultInjectingCaseIngestionService { ShouldThrow = true };
        var service = new UserProfileDraftService(
            dbContext,
            _storageFixture.StorageEngine,
            new DocumentReferenceGuard(dbContext),
            TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance,
            faultIngestion);

        var edit = await service.UpdatePersonalIdentityAsync(profile.UserId, new UpdatePersonalIdentityRequest(
            1,
            FirstName: "Ingest",
            FatherName: "Fault",
            GrandfatherName: "Ali",
            FamilyName: "User",
            IdentityType: IdentityDocumentType.NationalIdCard,
            Nationality: NationalityCode.Yemeni,
            NationalId: "7788990011",
            IssuingAuthority: "Civil Registry",
            IssueDate: new DateOnly(2020, 1, 1),
            ExpiryDate: new DateOnly(2030, 1, 1),
            PlaceOfBirth: "Sanaa",
            DateOfBirth: new DateOnly(1990, 6, 1)));
        var version = edit.Value!.EditVersion;

        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var s = new MemoryStream(TestStorageFixture.ValidPngBytes());
            var up = await service.UploadDraftDocumentAsync(profile.UserId, docType, $"{docType}.png", "image/png", s, version);
            Assert.True(up.Succeeded);
            version++;
        }

        var submitRes = await service.SubmitDraftAsync(profile.UserId, new SubmitDraftRequest(version));
        Assert.True(submitRes.Succeeded);
        Assert.Equal(1, faultIngestion.Calls);
        Assert.NotNull(faultIngestion.LastRequest);

        var snapshot = await dbContext.VerificationSnapshots.AsNoTracking().FirstOrDefaultAsync(s => s.Id == submitRes.Value!.SnapshotId);
        var vReq = await dbContext.VerificationRequests.AsNoTracking().FirstOrDefaultAsync(r => r.Id == submitRes.Value!.RequestId);
        Assert.NotNull(snapshot);
        Assert.NotNull(vReq);
        Assert.Equal("Submitted", vReq!.RequestStatus);
        Assert.Equal(CaseIngestionStatus.RetryPending, vReq.IngestionStatus);
        Assert.Equal(1, vReq.IngestionAttemptCount);
        Assert.NotNull(vReq.NextIngestionRetryAtUtc);
        Assert.Equal("RetryPending", submitRes.Value!.IngestionStatus);
    }

    [Fact]
    public void UnitIsolationGuard_And_MissingKeyLoader_Validation()
    {
        var guardEx = Assert.Throws<InvalidOperationException>(() =>
            TestDbContextHelper.EnsureIsolatedUnitDatabase(
                "Host=localhost;Port=5434;Database=hamoola_dev;Username=postgres;Password=postgres"));
        Assert.Contains("hamoola_dev", guardEx.Message, StringComparison.OrdinalIgnoreCase);

        var keyEx = Assert.Throws<InvalidOperationException>(() =>
            Hamoola.BuildingBlocks.Security.ConfiguredKeyLoader.ResolveRequiredKey(null, "RegistrationSecurity:HmacKey"));
        Assert.Contains("RegistrationSecurity:HmacKey", keyEx.Message, StringComparison.Ordinal);
        Assert.Contains("user-secrets", keyEx.Message, StringComparison.OrdinalIgnoreCase);
    }
}
