using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Storage;
using Hamoola.UserManagement.Infrastructure.Workers;
using Hamoola.UserManagement.Tests.Unit.Drafts;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.Workers;

public class DocumentCleanupWorkerTests : IDisposable
{
    private readonly string _testRoot;
    private readonly PhysicalStorageOptions _options;
    private readonly PhysicalStorageEngine _engine;
    private readonly DocumentCleanupWorker _worker;

    public DocumentCleanupWorkerTests()
    {
        _testRoot = Path.Combine(Path.GetTempPath(), "HamoolaCleanupTest_" + Guid.NewGuid().ToString("N"));
        _options = new PhysicalStorageOptions
        {
            RootPath = _testRoot,
            TempDirectoryName = "temp",
            MaxFileSizeBytes = 5 * 1024 * 1024,
            MinFileSizeBytes = 1,
            AllowedExtensions = [".jpg", ".jpeg", ".png", ".pdf"],
            TempFileRetentionHours = 1, // 1 hour for test
            CleanupIntervalMinutes = 60
        };
        var optionsWrapper = Options.Create(_options);
        var validator = new FileIntegrityValidator(optionsWrapper);
        _engine = new PhysicalStorageEngine(optionsWrapper, validator, NullLogger<PhysicalStorageEngine>.Instance);
        _worker = new DocumentCleanupWorker(_engine, optionsWrapper, NullLogger<DocumentCleanupWorker>.Instance);
    }

    public void Dispose()
    {
        try
        {
            if (Directory.Exists(_testRoot))
            {
                Directory.Delete(_testRoot, recursive: true);
            }
        }
        catch
        {
            // Ignore test cleanup exceptions
        }
    }

    [Fact]
    public async Task Worker_ShouldCleanExpiredTempFiles_And_PreserveFreshFiles()
    {
        byte[] pngBytes = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

        // 1. Create a fresh temp file
        using var stream1 = new MemoryStream(pngBytes);
        var freshTemp = await _engine.SaveTempFileAsync(stream1, "fresh.png", "image/png");

        // 2. Create an expired temp file by modifying LastWriteTimeUtc
        using var stream2 = new MemoryStream(pngBytes);
        var expiredTemp = await _engine.SaveTempFileAsync(stream2, "expired.png", "image/png");
        var expiredFullPath = _engine.ResolveAndValidatePath(expiredTemp.TempRelativePath);
        File.SetLastWriteTimeUtc(expiredFullPath, DateTime.UtcNow.AddHours(-3));

        // 3. Promote a third file to permanent storage
        using var stream3 = new MemoryStream(pngBytes);
        var promotedTemp = await _engine.SaveTempFileAsync(stream3, "permanent.png", "image/png");
        var permanentPath = await _engine.PromoteTempFileAsync(promotedTemp.TempRelativePath, "individual", ".png");

        // Execute cleanup
        var cleanedCount = await _worker.PerformCleanupAsync(CancellationToken.None);

        Assert.Equal(1, cleanedCount);

        // Expired temp file deleted
        Assert.False(await _engine.FileExistsAsync(expiredTemp.TempRelativePath));

        // Fresh temp file still exists
        Assert.True(await _engine.FileExistsAsync(freshTemp.TempRelativePath));

        // Permanent file strictly preserved!
        Assert.True(await _engine.FileExistsAsync(permanentPath));
    }

    private sealed class StaticPathProvider(params string[] paths) : IProtectedStoragePathProvider
    {
        public Task<IReadOnlyCollection<string>> GetProtectedPathsAsync(CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyCollection<string>>(paths);
    }

    private sealed class FailingPathProvider : IProtectedStoragePathProvider
    {
        public Task<IReadOnlyCollection<string>> GetProtectedPathsAsync(CancellationToken cancellationToken = default)
            => throw new InvalidOperationException("Simulated storage path provider outage.");
    }

    [Fact]
    public async Task Worker_FailClosed_AbortsPermanentCleanup_WhenAnyProviderThrows()
    {
        byte[] pngBytes = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

        using var stream1 = new MemoryStream(pngBytes);
        var tempProtected = await _engine.SaveTempFileAsync(stream1, "protected.png", "image/png");
        var protectedPath = await _engine.PromoteTempFileAsync(tempProtected.TempRelativePath, "driver", ".png");
        File.SetLastWriteTimeUtc(_engine.ResolveAndValidatePath(protectedPath), DateTime.UtcNow.AddDays(-5));

        using var stream2 = new MemoryStream(pngBytes);
        var tempOrphan = await _engine.SaveTempFileAsync(stream2, "orphan.png", "image/png");
        var orphanPath = await _engine.PromoteTempFileAsync(tempOrphan.TempRelativePath, "driver", ".png");
        File.SetLastWriteTimeUtc(_engine.ResolveAndValidatePath(orphanPath), DateTime.UtcNow.AddDays(-5));

        var services = new ServiceCollection();
        services.AddSingleton<IProtectedStoragePathProvider>(new StaticPathProvider(protectedPath));
        services.AddSingleton<IProtectedStoragePathProvider, FailingPathProvider>();
        await using var sp = services.BuildServiceProvider();

        var worker = new DocumentCleanupWorker(
            _engine,
            Options.Create(_options),
            NullLogger<DocumentCleanupWorker>.Instance,
            sp.GetRequiredService<IServiceScopeFactory>());

        var cleaned = await worker.PerformCleanupAsync(CancellationToken.None);

        Assert.Equal(0, cleaned);
        Assert.True(await _engine.FileExistsAsync(protectedPath));
        Assert.True(await _engine.FileExistsAsync(orphanPath));
    }

    [Fact]
    public async Task Worker_DeletesOnlyTrueOrphans_AndProtectsUserManagementAndVerificationDocuments()
    {
        using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Cleanup Guard Driver");
        byte[] pngBytes = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

        async Task<string> CreateAgedPermanentFileAsync(string category)
        {
            using var s = new MemoryStream(pngBytes);
            var t = await _engine.SaveTempFileAsync(s, $"{category}.png", "image/png");
            var perm = await _engine.PromoteTempFileAsync(t.TempRelativePath, category, ".png");
            File.SetLastWriteTimeUtc(_engine.ResolveAndValidatePath(perm), DateTime.UtcNow.AddDays(-5));
            return perm;
        }

        var profileDocPath = await CreateAgedPermanentFileAsync("driver");
        var snapshotDocPath = await CreateAgedPermanentFileAsync("driver");
        var opDocPath = await CreateAgedPermanentFileAsync("driver");
        var verificationDocPath = await CreateAgedPermanentFileAsync("TransportCompany");
        var trueOrphanPath = await CreateAgedPermanentFileAsync("driver");

        db.ProfileDocuments.Add(new ProfileDocument
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            DocumentType = "LicenseFrontImage",
            FileName = "front.png",
            MimeType = "image/png",
            FileSizeBytes = pngBytes.Length,
            StoragePath = profileDocPath,
            Sha256Hash = "hash1",
            DocumentStatus = "Uploaded",
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        });

        var snap = new VerificationSnapshot
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SubmissionNumber = 1,
            AccountType = "Driver",
            DraftSubjectType = Hamoola.BuildingBlocks.Contracts.Verification.DraftSubjectType.DriverLicense,
            SnapshotDataPayload = "{}",
            SnapshotSha256 = "snapsha",
            CapturedAtUtc = DateTimeOffset.UtcNow
        };
        db.VerificationSnapshots.Add(snap);
        db.VerificationSnapshotDocuments.Add(new VerificationSnapshotDocument
        {
            Id = Guid.NewGuid(),
            SnapshotId = snap.Id,
            DocumentId = Guid.NewGuid(),
            DocumentType = "LicenseBackImage",
            FileName = "back.png",
            MimeType = "image/png",
            FileSizeBytes = pngBytes.Length,
            StoragePath = snapshotDocPath,
            Sha256Hash = "hash2",
            CapturedAtUtc = DateTimeOffset.UtcNow
        });

        var op = new DocumentUploadOperation
        {
            Id = Guid.NewGuid(),
            UserId = profile.UserId,
            UserProfileId = profile.Id,
            OperationKind = "DraftUpload",
            DocumentType = "LicenseFrontImage",
            AccountType = "driver",
            TargetDocumentId = Guid.NewGuid(),
            OriginalFileName = "op.png",
            DeclaredContentType = "image/png",
            PermanentRelativePath = opDocPath,
            Status = DocumentUploadStatus.FilesPromoted,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        db.DocumentUploadOperations.Add(op);

        db.VerificationDocuments.Add(new VerificationDocument
        {
            Id = Guid.NewGuid(),
            OwnerUserId = profile.UserId,
            StoragePath = verificationDocPath,
            OriginalFileName = "tc.png",
            ContentType = "image/png",
            FileSizeBytes = pngBytes.Length,
            Sha256Checksum = "tcsha",
            CreatedAtUtc = DateTimeOffset.UtcNow
        });

        await db.SaveChangesAsync();

        try
        {
            var services = new ServiceCollection();
            services.AddSingleton(db);
            services.AddScoped<IProtectedStoragePathProvider, UserManagementProtectedStoragePathProvider>();
            await using var sp = services.BuildServiceProvider();

            var worker = new DocumentCleanupWorker(
                _engine,
                Options.Create(_options),
                NullLogger<DocumentCleanupWorker>.Instance,
                sp.GetRequiredService<IServiceScopeFactory>());

            var cleaned = await worker.PerformCleanupAsync(CancellationToken.None);

            Assert.Equal(1, cleaned);
            Assert.True(await _engine.FileExistsAsync(profileDocPath));
            Assert.True(await _engine.FileExistsAsync(snapshotDocPath));
            Assert.True(await _engine.FileExistsAsync(opDocPath));
            Assert.True(await _engine.FileExistsAsync(verificationDocPath));
            Assert.False(await _engine.FileExistsAsync(trueOrphanPath));
        }
        finally
        {
            // Ensure synthetic DocumentUploadOperation does not remain pending in shared hamoola_unit_tests DB
            op.Status = DocumentUploadStatus.Completed;
            op.CompletedAtUtc = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync();
        }
    }

    [Fact]
    public async Task Worker_FailClosed_PreservesExpiredTempFiles_WhenDbMissingOrQueryFails()
    {
        var tempRelativePath = Path.Combine(_options.TempDirectoryName, "protected-during-db-outage.tmp").Replace('\\', '/');
        var tempPhysicalPath = _engine.ResolveAndValidatePath(tempRelativePath);
        Directory.CreateDirectory(Path.GetDirectoryName(tempPhysicalPath)!);
        await File.WriteAllBytesAsync(tempPhysicalPath, [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
        File.SetLastWriteTimeUtc(tempPhysicalPath, DateTime.UtcNow.AddDays(-5));

        // 1. Scope factory without UserManagementDbContext registered -> Fail-Closed (0 temp files deleted)
        var emptyServices = new ServiceCollection();
        await using (var spNoDb = emptyServices.BuildServiceProvider())
        {
            var workerNoDb = new DocumentCleanupWorker(
                _engine,
                Options.Create(_options),
                NullLogger<DocumentCleanupWorker>.Instance,
                spNoDb.GetRequiredService<IServiceScopeFactory>());

            var cleaned = await workerNoDb.PerformCleanupAsync(CancellationToken.None);
            Assert.Equal(0, cleaned);
            Assert.True(await _engine.FileExistsAsync(tempRelativePath));
        }

        // 2. Scope factory with unreachable DB (failing query) -> Fail-Closed (0 temp files deleted)
        var brokenServices = new ServiceCollection();
        brokenServices.AddScoped(_ =>
        {
            var opts = new DbContextOptionsBuilder<UserManagementDbContext>()
                .UseNpgsql("Host=localhost;Port=59999;Database=nonexistent_fail_closed;Username=postgres;Password=x;Timeout=1")
                .Options;
            return new UserManagementDbContext(opts);
        });
        await using (var spBroken = brokenServices.BuildServiceProvider())
        {
            var workerBroken = new DocumentCleanupWorker(
                _engine,
                Options.Create(_options),
                NullLogger<DocumentCleanupWorker>.Instance,
                spBroken.GetRequiredService<IServiceScopeFactory>());

            var cleaned = await workerBroken.PerformCleanupAsync(CancellationToken.None);
            Assert.Equal(0, cleaned);
            Assert.True(await _engine.FileExistsAsync(tempRelativePath));
        }
    }
}

