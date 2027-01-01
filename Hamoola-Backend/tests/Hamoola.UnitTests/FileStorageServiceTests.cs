using System.Text;
using Hamoola.BuildingBlocks.Storage;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using Xunit;

namespace Hamoola.UnitTests;

public sealed class FileStorageServiceTests : IDisposable
{
    private readonly string _tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-storage-test-{Guid.NewGuid():N}");

    [Fact]
    public async Task SaveAndOpenRead_ValidJpegPayload_PersistsInsideIsolatedRequestFolder()
    {
        var ct = TestContext.Current.CancellationToken;
        var service = CreateService();
        var userId = Guid.CreateVersion7();
        var requestId = Guid.CreateVersion7();
        var jpegBytes = new byte[]
        {
            0xFF, 0xD8,
            0xFF, 0xE0, 0x00, 0x04, 0x4A, 0x46,
            0xFF, 0xDA, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3F, 0x00, 0x11, 0x22,
            0xFF, 0xD9
        };

        var saved = await service.SaveVerificationDocumentAsync(
            userId,
            requestId,
            "ID_FRONT",
            "image/jpeg",
            jpegBytes,
            ct);

        Assert.StartsWith($"verification/{userId:D}/{requestId:D}/ID_FRONT_", saved.StorageKey, StringComparison.Ordinal);
        Assert.EndsWith(".jpg", saved.StorageKey, StringComparison.Ordinal);
        Assert.Equal("image/jpeg", saved.MimeType);
        Assert.Equal(jpegBytes.Length, saved.SizeBytes);

        await using (var opened = await service.OpenReadAsync(saved.StorageKey, ct))
        {
            Assert.NotNull(opened);
            Assert.Equal("image/jpeg", opened.MimeType);

            using var ms = new MemoryStream();
            await opened.Content.CopyToAsync(ms, ct);
            Assert.Equal(jpegBytes, ms.ToArray());
        }

        await service.DeleteIfExistsAsync(saved.StorageKey, ct);
        Assert.Null(await service.OpenReadAsync(saved.StorageKey, ct));
    }

    [Fact]
    public void IsAllowedDocumentPayload_RejectsSpoofedMimeOrExecutablePayload()
    {
        var service = CreateService();
        var fakeExe = Encoding.ASCII.GetBytes("MZ\x90\x00This is not a JPEG");

        var ok = service.IsAllowedDocumentPayload(fakeExe, "image/jpeg", out _, out _);
        Assert.False(ok);
    }

    [Fact]
    public async Task OpenReadAsync_RejectsPathTraversalAttempt()
    {
        var service = CreateService();
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.OpenReadAsync("../../appsettings.json", TestContext.Current.CancellationToken));
    }

    private LocalDiskFileStorageService CreateService()
    {
        Directory.CreateDirectory(_tempRoot);
        var opts = Options.Create(new FileStorageOptions
        {
            RootPath = "App_Data/verification-uploads",
            MaxFileSizeBytes = 15 * 1024 * 1024
        });
        return new LocalDiskFileStorageService(opts, new TestHostEnvironment(_tempRoot));
    }

    public void Dispose()
    {
        if (Directory.Exists(_tempRoot))
        {
            Directory.Delete(_tempRoot, recursive: true);
        }
    }

    private sealed class TestHostEnvironment(string contentRootPath) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Development";
        public string ApplicationName { get; set; } = "Hamoola.Tests";
        public string ContentRootPath { get; set; } = contentRootPath;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}
