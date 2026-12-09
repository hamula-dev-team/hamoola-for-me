using System.Diagnostics;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.BuildingBlocks.Security;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Xunit;
using CompleteRegistrationRequest = Hamoola.UserManagement.Application.CompleteRegistrationRequest;

namespace Hamoola.Api.IntegrationTests.Phase7;

[Collection("DatabaseCollection")]
public sealed class Phase72CrashRecoveryAndIsolationTests : IDisposable
{
    private const string AccessTokenHeader = "X-Registration-Access-Token";
    private const string Password = "Phase72StrongPass#2026";
    private readonly string _isolatedStorageRoot = Path.Combine(
        Path.GetTempPath(),
        "HamoolaPhase72Storage_" + Guid.NewGuid().ToString("N"));

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public void Dispose()
    {
        try
        {
            if (Directory.Exists(_isolatedStorageRoot))
            {
                Directory.Delete(_isolatedStorageRoot, recursive: true);
            }
        }
        catch
        {
            // Ignore transient cleanup lock
        }
    }

    private sealed class AdjustableClock(DateTimeOffset initialUtc) : TimeProvider
    {
        private DateTimeOffset _utcNow = initialUtc;
        public override DateTimeOffset GetUtcNow() => _utcNow;
        public void Advance(TimeSpan delta) => _utcNow = _utcNow.Add(delta);
    }

    private sealed class StorageFaultControl
    {
        public int FailPromoteCount { get; set; }
        public bool MovePhysicalThenThrow { get; set; }
        public CancellationTokenSource? CancelTokenOnPromote { get; set; }
        public int PromoteCalls { get; set; }
    }

    private sealed class FaultControlledStorageEngine(
        IPhysicalStorageEngine inner,
        StorageFaultControl control) : IPhysicalStorageEngine
    {
        public Task<TempFileResult> SaveTempFileAsync(
            Stream contentStream,
            string originalFileName,
            string declaredContentType,
            CancellationToken cancellationToken = default) =>
            inner.SaveTempFileAsync(contentStream, originalFileName, declaredContentType, cancellationToken);

        public Task<TempFileResult> SaveTempFileAsync(
            Stream contentStream,
            string originalFileName,
            string declaredContentType,
            IReadOnlyCollection<string>? allowedExtensions,
            CancellationToken cancellationToken = default) =>
            inner.SaveTempFileAsync(contentStream, originalFileName, declaredContentType, allowedExtensions, cancellationToken);

        public Task<string> PromoteTempFileAsync(
            string tempRelativePath,
            string accountType,
            string extension,
            CancellationToken cancellationToken = default) =>
            PromoteTempFileToPathAsync(
                tempRelativePath,
                $"{accountType}/{DateTimeOffset.UtcNow:yyyy}/{DateTimeOffset.UtcNow:MM}/{Guid.NewGuid():N}{extension}",
                cancellationToken);

        public async Task<string> PromoteTempFileToPathAsync(
            string tempRelativePath,
            string destinationRelativePath,
            CancellationToken cancellationToken = default)
        {
            control.PromoteCalls++;

            if (control.CancelTokenOnPromote is not null)
            {
                var cts = control.CancelTokenOnPromote;
                control.CancelTokenOnPromote = null;
                cts.Cancel();
                cancellationToken.ThrowIfCancellationRequested();
            }

            if (control.MovePhysicalThenThrow)
            {
                control.MovePhysicalThenThrow = false;
                // Execute actual physical File.Move on disk, then simulate abrupt crash BEFORE DB saves FilesPromoted!
                await inner.PromoteTempFileToPathAsync(tempRelativePath, destinationRelativePath, cancellationToken);
                throw new IOException("Simulated crash immediately after File.Move before Database FilesPromoted commit.");
            }

            if (control.FailPromoteCount > 0)
            {
                control.FailPromoteCount--;
                throw new IOException("Simulated transient storage I/O failure during PromoteTempFileToPathAsync.");
            }

            return await inner.PromoteTempFileToPathAsync(tempRelativePath, destinationRelativePath, cancellationToken);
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

    private PostgreSqlHamoolaWebApplicationFactory CreateIsolatedFactory(
        AdjustableClock? clock = null,
        StorageFaultControl? faultControl = null)
    {
        var config = new Dictionary<string, string?>
        {
            ["Storage:RootPath"] = _isolatedStorageRoot
        };

        return new PostgreSqlHamoolaWebApplicationFactory(config, services =>
        {
            if (clock is not null)
            {
                services.RemoveAll<TimeProvider>();
                services.AddSingleton<TimeProvider>(clock);
            }

            if (faultControl is not null)
            {
                services.RemoveAll<IPhysicalStorageEngine>();
                services.AddSingleton<IPhysicalStorageEngine>(sp =>
                    new FaultControlledStorageEngine(
                        ActivatorUtilities.CreateInstance<PhysicalStorageEngine>(sp),
                        faultControl));
            }
        });
    }

    private static byte[] CreateValidPngBytes(int size = 1024, byte salt = 0x2A)
    {
        var bytes = new byte[Math.Max(size, 16)];
        byte[] header = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
        Array.Copy(header, bytes, header.Length);
        bytes[^1] = salt;
        return bytes;
    }

    private static async Task<(HttpClient Client, Guid UserId, string Phone)> RegisterAndLoginAsync(
        PostgreSqlHamoolaWebApplicationFactory factory,
        string fullName)
    {
        var anon = factory.CreateClient();
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        using var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", "Mobile");
        startReq.Content = JsonContent.Create(new StartRegistrationRequest(
            Guid.NewGuid(), "Customer", fullName, phone, true, "local-test-v1"));
        var startResp = await anon.SendAsync(startReq);
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);
        var started = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;

        var otp = factory.LogSink.ExtractLatestDevOtp(phone)!;
        var verifyReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{started.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(otp))
        };
        verifyReq.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
        Assert.Equal(HttpStatusCode.OK, (await anon.SendAsync(verifyReq)).StatusCode);

        var completeReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{started.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest(Password))
        };
        completeReq.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
        Assert.Equal(HttpStatusCode.OK, (await anon.SendAsync(completeReq)).StatusCode);

        var loginResp = await anon.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, Password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokens = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;

        var meResp = await anon.SendAsync(new HttpRequestMessage(HttpMethod.Get, "/api/identity/auth/me")
        {
            Headers = { Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken) }
        });
        Assert.Equal(HttpStatusCode.OK, meResp.StatusCode);

        var completeData = (await completeReq.Content!.ReadAsStringAsync());
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);

        using var scope = factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var reg = await userDb.RegistrationProcesses.AsNoTracking().FirstAsync(r => r.RegistrationBindingId == started.RegistrationBindingId);
        return (client, reg.IdentityUserId!.Value, phone);
    }

    // ==================== 1. Initiated Expired Lease Recovery ====================

    [Fact]
    public async Task AD020_01_InitiatedExpiredLease_RecoveredByWorkerToCompensated()
    {
        var clock = new AdjustableClock(DateTimeOffset.UtcNow);
        Guid opId;
        Guid profileId;

        await using (var host1 = CreateIsolatedFactory(clock))
        {
            var (_, userId, _) = await RegisterAndLoginAsync(host1, "AD020 Initiated Crash User");
            using var scope1 = host1.Services.CreateScope();
            var db1 = scope1.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            profileId = (await db1.UserProfiles.FirstAsync(p => p.UserId == userId)).Id;

            opId = Guid.NewGuid();
            db1.DocumentUploadOperations.Add(new DocumentUploadOperation
            {
                Id = opId,
                UserId = userId,
                UserProfileId = profileId,
                OperationKind = "DraftUpload",
                DocumentType = "IdentityFront",
                AccountType = "individual",
                TargetDocumentId = Guid.NewGuid(),
                OriginalFileName = "abandoned_init.png",
                DeclaredContentType = "image/png",
                Status = DocumentUploadStatus.Initiated,
                LeaseOwner = "crashed-host1",
                LeaseExpiresAtUtc = clock.GetUtcNow().AddMinutes(-5),
                ConcurrencyVersion = 1,
                CreatedAtUtc = clock.GetUtcNow().AddMinutes(-6),
                UpdatedAtUtc = clock.GetUtcNow().AddMinutes(-6)
            });
            await db1.SaveChangesAsync();
        }

        await using (var host2 = CreateIsolatedFactory(clock))
        {
            using var scope2 = host2.Services.CreateScope();
            var recovery = scope2.ServiceProvider.GetRequiredService<IDocumentUploadRecoveryService>();
            await recovery.ProcessPendingOperationsAsync();

            var db2 = scope2.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            DocumentUploadOperation? op2 = null;
            for (var i = 0; i < 20; i++)
            {
                op2 = await db2.DocumentUploadOperations.AsNoTracking().FirstAsync(o => o.Id == opId);
                if (op2.Status == DocumentUploadStatus.Compensated) break;
                await Task.Delay(100);
            }

            Assert.Equal(DocumentUploadStatus.Compensated, op2!.Status);
            Assert.True(op2.IsPermanentFailure);
            Assert.NotNull(op2.CompensatedAtUtc);
            Assert.Empty(await db2.ProfileDocuments.AsNoTracking().Where(d => d.UserProfileId == profileId).ToListAsync());
        }
    }

    // ==================== 2. FilesStaged Expired Lease Recovery ====================

    [Fact]
    public async Task AD020_02_FilesStagedExpiredLease_RecoveredToCompensated_DeletesTempFile()
    {
        var clock = new AdjustableClock(DateTimeOffset.UtcNow);
        Guid opId;
        Guid profileId;
        string tempRelPath;

        await using (var host1 = CreateIsolatedFactory(clock))
        {
            var (_, userId, _) = await RegisterAndLoginAsync(host1, "AD020 FilesStaged Crash User");
            using var scope1 = host1.Services.CreateScope();
            var db1 = scope1.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var storage1 = scope1.ServiceProvider.GetRequiredService<IPhysicalStorageEngine>();
            profileId = (await db1.UserProfiles.FirstAsync(p => p.UserId == userId)).Id;

            await using var s = new MemoryStream(CreateValidPngBytes(1024, 0x3A));
            var staged = await storage1.SaveTempFileAsync(s, "staged_crash.png", "image/png");
            tempRelPath = staged.TempRelativePath;

            opId = Guid.NewGuid();
            db1.DocumentUploadOperations.Add(new DocumentUploadOperation
            {
                Id = opId,
                UserId = userId,
                UserProfileId = profileId,
                OperationKind = "DraftUpload",
                DocumentType = "IdentityFront",
                AccountType = "individual",
                TargetDocumentId = Guid.NewGuid(),
                OriginalFileName = "staged_crash.png",
                DeclaredContentType = "image/png",
                VerifiedMimeType = staged.VerifiedMimeType,
                VerifiedExtension = staged.VerifiedExtension,
                FileSizeBytes = staged.FileSizeBytes,
                Sha256Hash = staged.Sha256Hash,
                TempRelativePath = tempRelPath,
                PermanentRelativePath = $"individual/2026/11/{Guid.NewGuid():N}.png",
                Status = DocumentUploadStatus.FilesStaged,
                LeaseOwner = "crashed-host1",
                LeaseExpiresAtUtc = clock.GetUtcNow().AddMinutes(-4),
                ConcurrencyVersion = 2,
                CreatedAtUtc = clock.GetUtcNow().AddMinutes(-5),
                UpdatedAtUtc = clock.GetUtcNow().AddMinutes(-5)
            });
            await db1.SaveChangesAsync();
        }

        await using (var host2 = CreateIsolatedFactory(clock))
        {
            using var scope2 = host2.Services.CreateScope();
            var recovery = scope2.ServiceProvider.GetRequiredService<IDocumentUploadRecoveryService>();
            var storage2 = scope2.ServiceProvider.GetRequiredService<IPhysicalStorageEngine>();
            await recovery.ProcessPendingOperationsAsync();

            var db2 = scope2.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            DocumentUploadOperation? op2 = null;
            for (var i = 0; i < 20; i++)
            {
                op2 = await db2.DocumentUploadOperations.AsNoTracking().FirstAsync(o => o.Id == opId);
                if (op2.Status == DocumentUploadStatus.Compensated) break;
                await Task.Delay(100);
            }

            Assert.Equal(DocumentUploadStatus.Compensated, op2!.Status);
            Assert.False(await storage2.FileExistsAsync(tempRelPath));
            Assert.Empty(await storage2.ListPermanentFilesAsync(TimeSpan.Zero));
            Assert.Empty(await db2.ProfileDocuments.AsNoTracking().Where(d => d.UserProfileId == profileId).ToListAsync());
        }
    }

    // ==================== 3. Physical File.Move Succeeds Then Crash Before DB FilesPromoted ====================

    [Fact]
    public async Task AD020_03_FileMoveSucceedsThenCrashBeforeDbFilesPromoted_Host2IdempotentlyCompletes()
    {
        var clock = new AdjustableClock(DateTimeOffset.UtcNow);
        var faultControl = new StorageFaultControl();
        Guid userId;
        Guid opId;
        Guid targetDocId;
        string permPath;

        await using (var host1 = CreateIsolatedFactory(clock, faultControl))
        {
            var (client, uid, _) = await RegisterAndLoginAsync(host1, "AD020 MidPromote Crash User");
            userId = uid;

            faultControl.MovePhysicalThenThrow = true;

            using var form = new MultipartFormDataContent();
            using var file = new ByteArrayContent(CreateValidPngBytes(1500, 0x4B));
            file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(file, "file", "mid_move.png");
            form.Add(new StringContent("IdentityFront"), "documentType");
            form.Add(new StringContent("1"), "expectedEditVersion");

            var resp = await client.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.Equal(HttpStatusCode.InternalServerError, resp.StatusCode);

            using var scope1 = host1.Services.CreateScope();
            var db1 = scope1.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var storage1 = scope1.ServiceProvider.GetRequiredService<IPhysicalStorageEngine>();

            var op1 = await db1.DocumentUploadOperations.FirstAsync(o => o.UserId == userId);
            opId = op1.Id;
            targetDocId = op1.TargetDocumentId;
            permPath = op1.PermanentRelativePath!;

            // Verify: DB stayed DatabaseCommitted while File.Move ALREADY moved file to permanent path and removed temp!
            Assert.Equal(DocumentUploadStatus.DatabaseCommitted, op1.Status);
            Assert.False(await storage1.FileExistsAsync(op1.TempRelativePath!));
            Assert.True(await storage1.FileExistsAsync(permPath));
        }

        clock.Advance(TimeSpan.FromSeconds(10));

        await using (var host2 = CreateIsolatedFactory(clock))
        {
            using var scope2 = host2.Services.CreateScope();
            var recovery = scope2.ServiceProvider.GetRequiredService<IDocumentUploadRecoveryService>();
            await recovery.ProcessPendingOperationsAsync();

            var db2 = scope2.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            DocumentUploadOperation? op2 = null;
            for (var i = 0; i < 20; i++)
            {
                op2 = await db2.DocumentUploadOperations.AsNoTracking().FirstAsync(o => o.Id == opId);
                if (op2.Status == DocumentUploadStatus.Completed) break;
                await Task.Delay(100);
            }

            Assert.Equal(DocumentUploadStatus.Completed, op2!.Status);
            var docs = await db2.ProfileDocuments.AsNoTracking().Where(d => d.UserProfileId == op2.UserProfileId).ToListAsync();
            Assert.Single(docs); // No duplicate ProfileDocument!
            Assert.Equal(targetDocId, docs[0].Id);
            Assert.Equal("Uploaded", docs[0].DocumentStatus);
        }
    }

    // ==================== 4. CHECKSUM_MISMATCH During FilesPromoted ====================

    [Fact]
    public async Task AD020_04_FilesPromoted_ChecksumMismatch_CompensatesDbAndRestoresPriorAndSnapshot()
    {
        var clock = new AdjustableClock(DateTimeOffset.UtcNow);
        await using var factory = CreateIsolatedFactory(clock);
        var (client, userId, _) = await RegisterAndLoginAsync(factory, "AD020 Checksum User");

        // 1. Upload valid v1 document & commit Snapshot
        using (var v1Form = new MultipartFormDataContent())
        {
            using var v1File = new ByteArrayContent(CreateValidPngBytes(1024, 0x11));
            v1File.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            v1Form.Add(v1File, "file", "v1.png");
            v1Form.Add(new StringContent("IdentityFront"), "documentType");
            v1Form.Add(new StringContent("1"), "expectedEditVersion");
            Assert.Equal(HttpStatusCode.Created, (await client.PostAsync("/api/user-management/profiles/me/draft/documents", v1Form)).StatusCode);
        }

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var storage = scope.ServiceProvider.GetRequiredService<IPhysicalStorageEngine>();
        var profile = await db.UserProfiles.FirstAsync(p => p.UserId == userId);
        var v1Doc = await db.ProfileDocuments.FirstAsync(d => d.UserProfileId == profile.Id);

        var snap = new VerificationSnapshot
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SubmissionNumber = 1,
            AccountType = "Customer",
            SnapshotDataPayload = "{}",
            SnapshotSha256 = "snap-checksum-test",
            CapturedAtUtc = clock.GetUtcNow()
        };
        db.VerificationSnapshots.Add(snap);
        db.VerificationSnapshotDocuments.Add(new VerificationSnapshotDocument
        {
            Id = Guid.NewGuid(),
            SnapshotId = snap.Id,
            DocumentId = v1Doc.Id,
            DocumentType = v1Doc.DocumentType,
            FileName = v1Doc.FileName,
            MimeType = v1Doc.MimeType,
            FileSizeBytes = v1Doc.FileSizeBytes,
            StoragePath = v1Doc.StoragePath,
            Sha256Hash = v1Doc.Sha256Hash,
            CapturedAtUtc = clock.GetUtcNow()
        });

        // 2. Stage and move a corrupted v2 file in FilesPromoted state replacing v1
        await using var v2Stream = new MemoryStream(CreateValidPngBytes(1200, 0x55));
        var stagedV2 = await storage.SaveTempFileAsync(v2Stream, "v2_corrupt.png", "image/png");
        var v2PermPath = $"individual/2026/11/{Guid.NewGuid():N}.png";
        await storage.PromoteTempFileToPathAsync(stagedV2.TempRelativePath, v2PermPath);

        // Corrupt 1 byte on disk so SHA-256 differs from recorded op.Sha256Hash
        var fullCorruptPath = storage.ResolveAndValidatePath(v2PermPath);
        var corruptBytes = await File.ReadAllBytesAsync(fullCorruptPath);
        corruptBytes[^1] ^= 0xFF;
        await File.WriteAllBytesAsync(fullCorruptPath, corruptBytes);

        v1Doc.DocumentStatus = "Superseded";
        var v2DocId = Guid.NewGuid();
        db.ProfileDocuments.Add(new ProfileDocument
        {
            Id = v2DocId,
            UserProfileId = profile.Id,
            DocumentType = "IdentityFront",
            FileName = "v2_corrupt.png",
            MimeType = stagedV2.VerifiedMimeType,
            FileSizeBytes = stagedV2.FileSizeBytes,
            StoragePath = v2PermPath,
            Sha256Hash = stagedV2.Sha256Hash,
            DocumentStatus = "PendingPromotion",
            CreatedAtUtc = clock.GetUtcNow(),
            UpdatedAtUtc = clock.GetUtcNow()
        });

        var opId = Guid.NewGuid();
        db.DocumentUploadOperations.Add(new DocumentUploadOperation
        {
            Id = opId,
            UserId = userId,
            UserProfileId = profile.Id,
            OperationKind = "DraftReplace",
            DocumentType = "IdentityFront",
            AccountType = "individual",
            TargetDocumentId = v2DocId,
            ReplacedDocumentId = v1Doc.Id,
            ReplacedStoragePath = v1Doc.StoragePath,
            OriginalFileName = "v2_corrupt.png",
            DeclaredContentType = "image/png",
            VerifiedMimeType = stagedV2.VerifiedMimeType,
            VerifiedExtension = stagedV2.VerifiedExtension,
            FileSizeBytes = stagedV2.FileSizeBytes,
            Sha256Hash = stagedV2.Sha256Hash,
            TempRelativePath = stagedV2.TempRelativePath,
            PermanentRelativePath = v2PermPath,
            Status = DocumentUploadStatus.FilesPromoted,
            LeaseOwner = "crashed-worker",
            LeaseExpiresAtUtc = clock.GetUtcNow().AddMinutes(-2),
            ConcurrencyVersion = 4,
            CreatedAtUtc = clock.GetUtcNow().AddMinutes(-3),
            UpdatedAtUtc = clock.GetUtcNow().AddMinutes(-3)
        });
        await db.SaveChangesAsync();

        var recovery = scope.ServiceProvider.GetRequiredService<IDocumentUploadRecoveryService>();
        await recovery.ProcessPendingOperationsAsync();

        var finalOp = await db.DocumentUploadOperations.AsNoTracking().FirstAsync(o => o.Id == opId);
        Assert.Equal(DocumentUploadStatus.Compensated, finalOp.Status);
        Assert.Equal("CHECKSUM_MISMATCH", finalOp.FailureReason);
        Assert.False(await storage.FileExistsAsync(v2PermPath));
        Assert.Null(await db.ProfileDocuments.AsNoTracking().FirstOrDefaultAsync(d => d.Id == v2DocId));

        // Prior document and Snapshot document remain 100% preserved!
        var restoredV1 = await db.ProfileDocuments.AsNoTracking().FirstAsync(d => d.Id == v1Doc.Id);
        Assert.Equal("Uploaded", restoredV1.DocumentStatus);
        Assert.True(await storage.FileExistsAsync(restoredV1.StoragePath));
        Assert.True(await db.VerificationSnapshotDocuments.AsNoTracking().AnyAsync(s => s.SnapshotId == snap.Id && s.DocumentId == v1Doc.Id));
    }

    // ==================== 5. Five Retries Exhaustion -> IsExhausted + Failed ====================

    [Fact]
    public async Task AD020_05_ExhaustsFiveBackoffRetries_SetsIsExhaustedFailedAndStopsWorkerPolling()
    {
        var clock = new AdjustableClock(DateTimeOffset.UtcNow);
        var faultControl = new StorageFaultControl();

        await using var factory = CreateIsolatedFactory(clock, faultControl);
        var (client, userId, _) = await RegisterAndLoginAsync(factory, "AD020 Exhaustion User");

        faultControl.FailPromoteCount = 100; // Fail initial + all 5 retries

        using var form = new MultipartFormDataContent();
        using var file = new ByteArrayContent(CreateValidPngBytes(1024, 0x7E));
        file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        form.Add(file, "file", "exhaust.png");
        form.Add(new StringContent("IdentityFront"), "documentType");
        form.Add(new StringContent("1"), "expectedEditVersion");

        var failResp = await client.PostAsync("/api/user-management/profiles/me/draft/documents", form);
        Assert.Equal(HttpStatusCode.InternalServerError, failResp.StatusCode);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var recovery = scope.ServiceProvider.GetRequiredService<IDocumentUploadRecoveryService>();
        var op = await db.DocumentUploadOperations.AsNoTracking().SingleAsync(o => o.UserId == userId);

        // 5 backoff windows: [5s, 30s, 2m, 5m, 15m]
        TimeSpan[] deltas =
        [
            TimeSpan.FromSeconds(10),
            TimeSpan.FromSeconds(35),
            TimeSpan.FromMinutes(3),
            TimeSpan.FromMinutes(6),
            TimeSpan.FromMinutes(16)
        ];

        foreach (var delta in deltas)
        {
            clock.Advance(delta);
            await recovery.ProcessPendingOperationsAsync();
        }

        var exhaustedOp = await db.DocumentUploadOperations.AsNoTracking().FirstAsync(o => o.Id == op.Id);
        Assert.Equal(DocumentUploadStatus.Failed, exhaustedOp.Status);
        Assert.True(exhaustedOp.IsExhausted);
        Assert.Equal(6, exhaustedOp.RetryCount);
        Assert.Null(exhaustedOp.NextRetryAtUtc);

        // Further worker cycles MUST NOT retry exhausted operation
        var callsBefore = faultControl.PromoteCalls;
        clock.Advance(TimeSpan.FromHours(1));
        await recovery.ProcessPendingOperationsAsync();
        var afterExhaustedOp = await db.DocumentUploadOperations.AsNoTracking().FirstAsync(o => o.Id == op.Id);
        Assert.Equal(DocumentUploadStatus.Failed, afterExhaustedOp.Status);
        Assert.True(afterExhaustedOp.IsExhausted);
        Assert.Equal(6, afterExhaustedOp.RetryCount);
        Assert.Equal(callsBefore, faultControl.PromoteCalls);
    }

    // ==================== 6. Cancellation / Fault During Recovery Worker Itself ====================

    [Fact]
    public async Task AD020_06_CancellationDuringRecoveryWorker_RecoversCleanlyOnSubsequentCycle()
    {
        var clock = new AdjustableClock(DateTimeOffset.UtcNow);
        var faultControl = new StorageFaultControl();

        await using var factory = CreateIsolatedFactory(clock, faultControl);
        var (client, userId, _) = await RegisterAndLoginAsync(factory, "AD020 WorkerCancel User");

        faultControl.FailPromoteCount = 1;
        using var form = new MultipartFormDataContent();
        using var file = new ByteArrayContent(CreateValidPngBytes(1024, 0x8F));
        file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        form.Add(file, "file", "cancel_worker.png");
        form.Add(new StringContent("IdentityFront"), "documentType");
        form.Add(new StringContent("1"), "expectedEditVersion");

        Assert.Equal(HttpStatusCode.InternalServerError,
            (await client.PostAsync("/api/user-management/profiles/me/draft/documents", form)).StatusCode);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var recovery = scope.ServiceProvider.GetRequiredService<IDocumentUploadRecoveryService>();
        var op = await db.DocumentUploadOperations.FirstAsync(o => o.UserId == userId);

        // Inject CancellationToken cancellation MID-recovery inside PromoteTempFileToPathAsync
        clock.Advance(TimeSpan.FromSeconds(10));
        using var cts = new CancellationTokenSource();
        faultControl.CancelTokenOnPromote = cts;

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() =>
            recovery.ProcessPendingOperationsAsync(cts.Token));

        // After cancellation, operation stays DatabaseCommitted with active lease -> simulate lease expiration
        using (var midScope = factory.Services.CreateScope())
        {
            var midDb = midScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var midOp = await midDb.DocumentUploadOperations.FirstAsync(o => o.Id == op.Id);
            Assert.Equal(DocumentUploadStatus.DatabaseCommitted, midOp.Status);
            midOp.LeaseExpiresAtUtc = clock.GetUtcNow().AddSeconds(-5);
            await midDb.SaveChangesAsync();
        }

        // Next recovery cycle takes over expired lease cleanly and finishes without duplicates!
        await recovery.ProcessPendingOperationsAsync();
        using var verifyScope = factory.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var finalOp = await verifyDb.DocumentUploadOperations.AsNoTracking().FirstAsync(o => o.Id == op.Id);
        Assert.Equal(DocumentUploadStatus.Completed, finalOp.Status);
        Assert.Single(await verifyDb.ProfileDocuments.AsNoTracking().Where(d => d.UserProfileId == op.UserProfileId).ToListAsync());
    }

    // ==================== 7. Cryptographic Key Validation & Test Isolation Guards ====================

    [Fact]
    public void SecurityKeys_MissingOrInvalidKey_ThrowsExplicitErrorWithoutLeakingValues()
    {
        var missingEx = Assert.Throws<InvalidOperationException>(() =>
            ConfiguredKeyLoader.ResolveRequiredKey(null, "IdentitySecurity:OtpHmacKey"));
        Assert.Contains("IdentitySecurity:OtpHmacKey", missingEx.Message);
        Assert.Contains("dotnet user-secrets", missingEx.Message);

        var shortKey = Convert.ToBase64String(new byte[16]);
        var lenEx = Assert.Throws<InvalidOperationException>(() =>
            ConfiguredKeyLoader.ResolveRequiredKey(shortKey, "RegistrationSecurity:HmacKey"));
        Assert.Contains("RegistrationSecurity:HmacKey", lenEx.Message);
        Assert.Contains("32 bytes", lenEx.Message);
        Assert.DoesNotContain(shortKey, lenEx.Message);
    }

    [Fact]
    public void IsolationGuard_RejectsHamoolaDevConnectionString()
    {
        var ex = Assert.Throws<InvalidOperationException>(() =>
            PostgreSqlHamoolaWebApplicationFactory.EnsureIsolatedTestDatabase(
                "Host=localhost;Port=5434;Database=hamoola_dev;Username=postgres;Password=postgres_dev_password;"));
        Assert.Contains("hamoola_dev", ex.Message);
    }

    // ==================== 8. Real OS Process Kill & Restart (Hamoola.API.dll) ====================

    [Fact]
    public async Task RealOsProcessKill_OtpRegistrationAndPendingUploadRecovery_SurviveAcrossProcessRestart()
    {
        var apiBuildDir = Path.GetFullPath(Path.Combine(
            AppContext.BaseDirectory, "..", "..", "..", "..", "..", "Hamoola.API", "bin", "Debug", "net10.0"));
        var apiDllPath = Path.Combine(apiBuildDir, "Hamoola.API.dll");
        if (!File.Exists(apiDllPath))
        {
            apiBuildDir = AppContext.BaseDirectory;
            apiDllPath = Path.Combine(apiBuildDir, "Hamoola.API.dll");
        }
        Assert.True(File.Exists(apiDllPath), $"Expected Hamoola.API.dll at {apiDllPath}");

        var port = 5391 + Random.Shared.Next(1, 90);
        var baseUrl = $"http://127.0.0.1:{port}";

        var sharedSecrets = new Dictionary<string, string>
        {
            ["ASPNETCORE_ENVIRONMENT"] = "Development",
            ["ASPNETCORE_URLS"] = baseUrl,
            ["ConnectionStrings__DefaultConnection"] = PostgreSqlHamoolaWebApplicationFactory.TestConnectionString,
            ["Storage__RootPath"] = _isolatedStorageRoot,
            ["IdentitySecurity__OtpHmacKey"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
            ["IdentitySecurity__OtpEncryptionKey"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
            ["IdentitySecurity__OtpKeyVersion"] = "os-kill-otp-v1",
            ["IdentitySecurity__ProvisioningHmacKey"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
            ["RegistrationSecurity__HmacKey"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
            ["RegistrationSecurity__EncryptionKey"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
            ["RegistrationSecurity__KeyVersion"] = "os-kill-reg-v1"
        };

        Process StartApiProcess(List<string> logLines)
        {
            var psi = new ProcessStartInfo("dotnet", $"exec \"{apiDllPath}\"")
            {
                WorkingDirectory = apiBuildDir,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true
            };
            foreach (var kv in sharedSecrets)
            {
                psi.Environment[kv.Key] = kv.Value;
            }

            var proc = new Process { StartInfo = psi, EnableRaisingEvents = true };
            proc.OutputDataReceived += (_, e) => { if (e.Data is not null) lock (logLines) logLines.Add(e.Data); };
            proc.ErrorDataReceived += (_, e) => { if (e.Data is not null) lock (logLines) logLines.Add(e.Data); };
            Assert.True(proc.Start());
            proc.BeginOutputReadLine();
            proc.BeginErrorReadLine();
            return proc;
        }

        static async Task WaitForApiReadyAsync(HttpClient client, Process proc, List<string> logLines)
        {
            for (var i = 0; i < 60; i++)
            {
                if (proc.HasExited)
                {
                    string captured;
                    lock (logLines) captured = string.Join(Environment.NewLine, logLines.TakeLast(25));
                    throw new InvalidOperationException($"Hamoola.API process exited prematurely with code {proc.ExitCode}.\n{captured}");
                }

                try
                {
                    var resp = await client.GetAsync("/swagger/index.html");
                    if (resp.StatusCode == HttpStatusCode.OK) return;
                }
                catch
                {
                    // Not listening yet
                }

                await Task.Delay(250);
            }

            throw new TimeoutException("Timed out waiting for external Hamoola.API process to become ready.");
        }

        var logs1 = new List<string>();
        var logs2 = new List<string>();
        using var http = new HttpClient { BaseAddress = new Uri(baseUrl) };

        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        StartRegistrationResponse started;
        string otp;
        Guid interruptedOpId = Guid.NewGuid();
        Guid interruptedDocId = Guid.NewGuid();
        string stagedTempPath;

        // === PROCESS 1: Start OS process, begin OTP registration & stage an interrupted DatabaseCommitted upload ===
        var proc1 = StartApiProcess(logs1);
        try
        {
            await WaitForApiReadyAsync(http, proc1, logs1);

            using var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
            startReq.Headers.Add("X-Hamoola-Client-Channel", "Mobile");
            startReq.Content = JsonContent.Create(new StartRegistrationRequest(
                Guid.NewGuid(), "Customer", "OS Kill Test User", phone, true, "local-test-v1"));
            var startResp = await http.SendAsync(startReq);
            Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);
            started = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;

            // Extract OTP printed to stdout logs of external OS process 1
            string? foundOtp = null;
            for (var i = 0; i < 20 && foundOtp is null; i++)
            {
                lock (logs1)
                {
                    var otpLine = logs1.LastOrDefault(l => l.Contains("[DEV-OTP]"));
                    if (otpLine is not null)
                    {
                        var m = Regex.Match(otpLine, @"OTP Code:\s*(\d+)");
                        if (m.Success) foundOtp = m.Groups[1].Value;
                    }
                }
                if (foundOtp is null) await Task.Delay(100);
            }
            Assert.NotNull(foundOtp);
            otp = foundOtp!;

            // Seed an interrupted DatabaseCommitted upload with expired lease in hamoola_test & real staged temp file
            var storageOptions = Microsoft.Extensions.Options.Options.Create(new PhysicalStorageOptions { RootPath = _isolatedStorageRoot });
            var storageEngine = new PhysicalStorageEngine(storageOptions, new FileIntegrityValidator(storageOptions), Microsoft.Extensions.Logging.Abstractions.NullLogger<PhysicalStorageEngine>.Instance);
            await using var s = new MemoryStream(CreateValidPngBytes(1024, 0x9B));
            var temp = await storageEngine.SaveTempFileAsync(s, "os_kill_doc.png", "image/png");
            stagedTempPath = temp.TempRelativePath;

            var dbOptions = new DbContextOptionsBuilder<UserManagementDbContext>()
                .UseNpgsql(PostgreSqlHamoolaWebApplicationFactory.TestConnectionString)
                .Options;
            await using var setupDb = new UserManagementDbContext(dbOptions);
            var orphanUserId = Guid.NewGuid();
            var profile = new UserProfile
            {
                Id = Guid.NewGuid(),
                UserId = orphanUserId,
                FullName = "OS Kill Upload Profile",
                AccountType = UserAccountType.Customer,
                ProfileType = UserProfileType.Customer,
                VerificationStatus = "Unverified",
                CreatedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            };
            setupDb.UserProfiles.Add(profile);
            var permPath = $"individual/2026/11/{interruptedDocId:N}.png";
            setupDb.ProfileDocuments.Add(new ProfileDocument
            {
                Id = interruptedDocId,
                UserProfileId = profile.Id,
                DocumentType = "IdentityFront",
                FileName = "os_kill_doc.png",
                MimeType = temp.VerifiedMimeType,
                FileSizeBytes = temp.FileSizeBytes,
                StoragePath = permPath,
                Sha256Hash = temp.Sha256Hash,
                DocumentStatus = "PendingPromotion",
                CreatedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            });
            setupDb.DocumentUploadOperations.Add(new DocumentUploadOperation
            {
                Id = interruptedOpId,
                UserId = orphanUserId,
                UserProfileId = profile.Id,
                OperationKind = "DraftUpload",
                DocumentType = "IdentityFront",
                AccountType = "individual",
                TargetDocumentId = interruptedDocId,
                OriginalFileName = "os_kill_doc.png",
                DeclaredContentType = "image/png",
                VerifiedMimeType = temp.VerifiedMimeType,
                VerifiedExtension = temp.VerifiedExtension,
                FileSizeBytes = temp.FileSizeBytes,
                Sha256Hash = temp.Sha256Hash,
                TempRelativePath = stagedTempPath,
                PermanentRelativePath = permPath,
                Status = DocumentUploadStatus.DatabaseCommitted,
                LeaseOwner = $"pid-{proc1.Id}",
                LeaseExpiresAtUtc = DateTimeOffset.UtcNow.AddSeconds(-5),
                ConcurrencyVersion = 3,
                CreatedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-3),
                UpdatedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-3)
            });
            await setupDb.SaveChangesAsync();

            // KILL real OS process 1 abruptly!
            proc1.Kill(entireProcessTree: true);
            await proc1.WaitForExitAsync();
        }
        finally
        {
            if (!proc1.HasExited)
            {
                proc1.Kill(entireProcessTree: true);
            }
            proc1.Dispose();
        }

        // === PROCESS 2: Boot brand-new OS process with SAME persistent keys against hamoola_test ===
        var proc2 = StartApiProcess(logs2);
        try
        {
            await WaitForApiReadyAsync(http, proc2, logs2);

            // 1. Complete OTP verification & registration from Process 1 using Process 2 HTTP API!
            var verifyReq = new HttpRequestMessage(
                HttpMethod.Post, $"/api/user-management/registrations/{started.RegistrationBindingId}/otp/verify")
            {
                Content = JsonContent.Create(new VerifyRegistrationOtpRequest(otp))
            };
            verifyReq.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
            Assert.Equal(HttpStatusCode.OK, (await http.SendAsync(verifyReq)).StatusCode);

            var completeReq = new HttpRequestMessage(
                HttpMethod.Post, $"/api/user-management/registrations/{started.RegistrationBindingId}/complete")
            {
                Content = JsonContent.Create(new CompleteRegistrationRequest(Password))
            };
            completeReq.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
            Assert.Equal(HttpStatusCode.OK, (await http.SendAsync(completeReq)).StatusCode);

            // 2. Verify Process 2's live DocumentUploadRecoveryWorker automatically recovered interruptedOpId!
            var dbOptions = new DbContextOptionsBuilder<UserManagementDbContext>()
                .UseNpgsql(PostgreSqlHamoolaWebApplicationFactory.TestConnectionString)
                .Options;
            await using var verifyDb = new UserManagementDbContext(dbOptions);
            DocumentUploadOperation? recovered = null;
            for (var i = 0; i < 60; i++)
            {
                recovered = await verifyDb.DocumentUploadOperations.AsNoTracking().FirstAsync(o => o.Id == interruptedOpId);
                if (recovered.Status == DocumentUploadStatus.Completed) break;
                await Task.Delay(250);
            }

            Assert.Equal(DocumentUploadStatus.Completed, recovered!.Status);
            var finalDoc = await verifyDb.ProfileDocuments.AsNoTracking().FirstAsync(d => d.Id == interruptedDocId);
            Assert.Equal("Uploaded", finalDoc.DocumentStatus);
            Assert.False(File.Exists(Path.Combine(_isolatedStorageRoot, stagedTempPath.Replace('/', Path.DirectorySeparatorChar))));
            Assert.True(File.Exists(Path.Combine(_isolatedStorageRoot, finalDoc.StoragePath.Replace('/', Path.DirectorySeparatorChar))));
        }
        finally
        {
            if (!proc2.HasExited)
            {
                proc2.Kill(entireProcessTree: true);
            }
            proc2.Dispose();
        }
    }
}
