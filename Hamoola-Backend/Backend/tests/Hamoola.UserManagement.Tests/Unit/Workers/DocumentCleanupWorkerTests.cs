using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Infrastructure.Workers;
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
}

