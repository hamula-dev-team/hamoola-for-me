using System.Security;
using System.Security.Claims;
using System.Text;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.Storage;

public class PhysicalDocumentStorageTests : IDisposable
{
    private readonly string _testRoot;
    private readonly PhysicalStorageOptions _options;
    private readonly IOptions<PhysicalStorageOptions> _optionsWrapper;
    private readonly FileIntegrityValidator _validator;
    private readonly PhysicalStorageEngine _engine;

    public PhysicalDocumentStorageTests()
    {
        _testRoot = Path.Combine(Path.GetTempPath(), "HamoolaStorageTest_" + Guid.NewGuid().ToString("N"));
        _options = new PhysicalStorageOptions
        {
            RootPath = _testRoot,
            TempDirectoryName = "temp",
            MaxFileSizeBytes = 5 * 1024 * 1024, // 5 MiB for test
            MinFileSizeBytes = 1,
            AllowedExtensions = [".jpg", ".jpeg", ".png", ".pdf"],
            TempFileRetentionHours = 24,
            CleanupIntervalMinutes = 60
        };
        _optionsWrapper = Options.Create(_options);
        _validator = new FileIntegrityValidator(_optionsWrapper);
        _engine = new PhysicalStorageEngine(_optionsWrapper, _validator, NullLogger<PhysicalStorageEngine>.Instance);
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
    public void Validator_ShouldAcceptValidPngFile()
    {
        byte[] pngHeader = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
        var result = _validator.Validate("test_photo.png", "image/png", 1024, pngHeader, "sha256placeholder");

        Assert.True(result.IsValid);
        Assert.Equal(".png", result.VerifiedExtension);
        Assert.Equal("image/png", result.VerifiedMimeType);
    }

    [Fact]
    public void Validator_ShouldAcceptValidJpegFile()
    {
        byte[] jpegHeader = [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10];
        var result = _validator.Validate("id_card.jpg", "image/jpeg", 2048, jpegHeader, "sha256placeholder");

        Assert.True(result.IsValid);
        Assert.Equal(".jpg", result.VerifiedExtension);
        Assert.Equal("image/jpeg", result.VerifiedMimeType);
    }

    [Fact]
    public void Validator_ShouldAcceptValidPdfFile()
    {
        byte[] pdfHeader = [0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x37]; // %PDF-1.7
        var result = _validator.Validate("commercial_reg.pdf", "application/pdf", 4096, pdfHeader, "sha256placeholder");

        Assert.True(result.IsValid);
        Assert.Equal(".pdf", result.VerifiedExtension);
        Assert.Equal("application/pdf", result.VerifiedMimeType);
    }

    [Fact]
    public void Validator_ShouldRejectDisallowedExtension()
    {
        byte[] dummy = [0x4D, 0x5A, 0x90, 0x00]; // MZ executable
        var result = _validator.Validate("malware.exe", "application/octet-stream", 1024, dummy, "hash");

        Assert.False(result.IsValid);
        Assert.Equal("EXTENSION_NOT_ALLOWED", result.ErrorCode);
    }

    [Fact]
    public void Validator_ShouldRejectSignatureMismatch()
    {
        // Text content disguised as .png
        byte[] fakePng = Encoding.UTF8.GetBytes("This is plain text disguised as an image.");
        var result = _validator.Validate("fake.png", "image/png", fakePng.Length, fakePng, "hash");

        Assert.False(result.IsValid);
        Assert.Equal("INVALID_FILE_SIGNATURE", result.ErrorCode);
    }

    [Fact]
    public void Validator_ShouldRejectEmptyFile()
    {
        var result = _validator.Validate("empty.jpg", "image/jpeg", 0, [], "hash");

        Assert.False(result.IsValid);
        Assert.Equal("FILE_EMPTY", result.ErrorCode);
    }

    [Fact]
    public void Validator_ShouldRejectOversizedFile()
    {
        byte[] jpegHeader = [0xFF, 0xD8, 0xFF];
        var result = _validator.Validate("huge.jpg", "image/jpeg", 10 * 1024 * 1024, jpegHeader, "hash");

        Assert.False(result.IsValid);
        Assert.Equal("FILE_TOO_LARGE", result.ErrorCode);
    }

    [Theory]
    [InlineData("../secret.txt")]
    [InlineData("..\\secret.txt")]
    [InlineData("temp/../../windows/system32/cmd.exe")]
    [InlineData("C:\\absolute\\path.txt")]
    [InlineData("/etc/passwd")]
    [InlineData("file:stream")]
    public void ValidateSafeRelativePath_ShouldRejectTraversal(string dangerousPath)
    {
        Assert.ThrowsAny<Exception>(() => _validator.ValidateSafeRelativePath(dangerousPath));
    }

    [Fact]
    public async Task StorageEngine_SaveTempFile_ShouldCalculateCorrectSha256()
    {
        // Valid PNG bytes
        byte[] pngData = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x01, 0x02, 0x03];
        using var stream = new MemoryStream(pngData);

        var tempResult = await _engine.SaveTempFileAsync(stream, "photo.png", "image/png");

        Assert.NotNull(tempResult);
        Assert.StartsWith("temp/", tempResult.TempRelativePath);
        Assert.Equal(".png", tempResult.VerifiedExtension);
        Assert.Equal("image/png", tempResult.VerifiedMimeType);
        Assert.Equal(pngData.Length, tempResult.FileSizeBytes);

        // Verify SHA-256 matches actual file on disk
        var diskSha256 = await _engine.ComputeFileSha256Async(tempResult.TempRelativePath);
        Assert.Equal(tempResult.Sha256Hash, diskSha256);
    }

    [Fact]
    public async Task StorageEngine_PromoteTempFile_ShouldMoveToPermanentStructuredPath()
    {
        byte[] pdfData = [0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x34, 0x25, 0x25, 0x45, 0x4F, 0x46];
        using var stream = new MemoryStream(pdfData);

        var tempResult = await _engine.SaveTempFileAsync(stream, "license.pdf", "application/pdf");
        Assert.True(await _engine.FileExistsAsync(tempResult.TempRelativePath));

        var permanentPath = await _engine.PromoteTempFileAsync(
            tempResult.TempRelativePath, "driver", tempResult.VerifiedExtension);

        // Temp file moved, permanent file exists
        Assert.False(await _engine.FileExistsAsync(tempResult.TempRelativePath));
        Assert.True(await _engine.FileExistsAsync(permanentPath));

        // Format must be: driver/{yyyy}/{MM}/{guid}.pdf
        Assert.StartsWith("driver/", permanentPath);
        Assert.EndsWith(".pdf", permanentPath);

        // Content integrity preserved
        await using var readStream = await _engine.OpenReadStreamAsync(permanentPath);
        using var memory = new MemoryStream();
        await readStream.CopyToAsync(memory);
        Assert.Equal(pdfData, memory.ToArray());
    }

    [Fact]
    public async Task StorageEngine_DeleteFile_ShouldRemoveFromDisk()
    {
        byte[] data = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
        using var stream = new MemoryStream(data);

        var tempResult = await _engine.SaveTempFileAsync(stream, "test.png", "image/png");
        Assert.True(await _engine.FileExistsAsync(tempResult.TempRelativePath));

        var deleted = await _engine.DeleteFileAsync(tempResult.TempRelativePath);
        Assert.True(deleted);
        Assert.False(await _engine.FileExistsAsync(tempResult.TempRelativePath));
    }

    [Fact]
    public async Task StorageEngine_MissingFile_ShouldThrowFileNotFoundException()
    {
        await Assert.ThrowsAsync<FileNotFoundException>(() =>
            _engine.OpenReadStreamAsync("non_existent_folder/missing.png"));
    }

    [Fact]
    public async Task PhysicalDocumentStorageService_Authorization_ShouldDenyUnauthorizedUser()
    {
        using var dbContext = Hamoola.UserManagement.Tests.Unit.Drafts.TestDbContextHelper.CreateDbContext();

        var service = new PhysicalDocumentStorageService(
            dbContext,
            _engine,
            TimeProvider.System,
            NullLogger<PhysicalDocumentStorageService>.Instance);

        var ownerUserId = Guid.NewGuid();
        var strangerUserId = Guid.NewGuid();

        // Valid JPEG bytes
        byte[] jpegData = [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46];
        using var uploadStream = new MemoryStream(jpegData);

        var uploadResult = await service.UploadDocumentAsync(
            ownerUserId,
            "NationalId",
            "my_national_id.jpg",
            "image/jpeg",
            uploadStream);

        Assert.True(uploadResult.Succeeded);
        var documentId = uploadResult.Document!.Id;

        // Stranger user attempts to download
        var strangerPrincipal = new ClaimsPrincipal(new ClaimsIdentity(
        [
            new Claim("sub", strangerUserId.ToString())
        ], "TestAuth"));

        var downloadResult = await service.GetDocumentStreamAsync(documentId, strangerPrincipal);
        Assert.False(downloadResult.Succeeded);
        Assert.Equal("FORBIDDEN", downloadResult.ErrorCode);

        // Owner attempts to download -> succeeds
        var ownerPrincipal = new ClaimsPrincipal(new ClaimsIdentity(
        [
            new Claim("sub", ownerUserId.ToString())
        ], "TestAuth"));

        var ownerDownload = await service.GetDocumentStreamAsync(documentId, ownerPrincipal);
        Assert.True(ownerDownload.Succeeded);
        Assert.NotNull(ownerDownload.ContentStream);
        await ownerDownload.ContentStream.DisposeAsync();

        // Reviewer/Admin attempts to download -> succeeds
        var adminPrincipal = new ClaimsPrincipal(new ClaimsIdentity(
        [
            new Claim("sub", strangerUserId.ToString()),
            new Claim(ClaimTypes.Role, "VerificationReviewer")
        ], "TestAuth"));

        var adminDownload = await service.GetDocumentStreamAsync(documentId, adminPrincipal);
        Assert.True(adminDownload.Succeeded);
        Assert.NotNull(adminDownload.ContentStream);
        await adminDownload.ContentStream.DisposeAsync();

        // Cleanup test document from DB & disk
        await service.DeleteDocumentAsync(documentId, ownerPrincipal);
    }
}
